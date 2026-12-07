import logging
from rest_framework import generics, status
from rest_framework.response import Response
from student_manager.models import *
from user_manager.authentication import *
from user_manager.models import *
from .models import *
from .serializers import *
from datetime import datetime
from rest_framework.views import APIView
from django.db.models import Avg
from datetime import datetime
import google.generativeai as genai
from .helper_functions import FeatureHelper
from django.db.models import OuterRef, Subquery
from utils.interaction_ml import InteractionML
from googleapiclient.discovery import build
from uuid import uuid4
from io import BytesIO
import zipfile
import threading
import os

# API keys come from .env (they used to be hard-coded here).
from django.conf import settings
from rest_framework.exceptions import APIException, NotFound, PermissionDenied
YOUTUBE_API_SERVICE_NAME = 'youtube'
YOUTUBE_API_VERSION = 'v3'
youtube = build(YOUTUBE_API_SERVICE_NAME, YOUTUBE_API_VERSION, developerKey=settings.YOUTUBE_API_KEY)
genai.configure(api_key=settings.GEMINI_API_KEY)
model = genai.GenerativeModel('gemini-1.5-flash')

AI_UNAVAILABLE = ("The AI service (Google Gemini) is unavailable right now. "
                  "If this persists, check GEMINI_API_KEY in backend/.env.")


class AIUnavailable(APIException):
    status_code = 503
    default_detail = AI_UNAVAILABLE
    default_code = "ai_unavailable"


def ask_gemini(text):
    """Gemini call that fails as 503 "AI unavailable" instead of a generic
    400 "Invalid details", which made callers think their input was wrong."""
    try:
        return model.generate_content(text).text
    except Exception as e:
        logging.getLogger(__name__).warning("Gemini call failed: %s", str(e).splitlines()[0][:200])
        raise AIUnavailable()


def youtube_links(query):
    """Related videos are a nice-to-have: a YouTube failure must not lose the answer."""
    try:
        search_response = youtube.search().list(q=query, part='snippet', maxResults=3, type='video').execute()
    except Exception as e:
        logging.getLogger(__name__).warning("YouTube search failed: %s", str(e)[:200])
        return {}
    return {
        item['snippet']['title']: f"https://www.youtube.com/watch?v={item['id']['videoId']}"
        for item in search_response.get('items', [])
    }

class TimetableAPIView(generics.ListAPIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsStaffOrStudentOnly]
    serializer_class = TimetableSerializer

    def get_queryset(self):
        user = self.request.user
        day=self.kwargs.get("day")
        if user.user_type == "student":
            return Timetable.objects.filter(day= day, subject__klass=user.klass).order_by('time')
        else:
            return Timetable.objects.filter(day=day, subject__staff=user).order_by('time')


class EventAPIView(generics.ListCreateAPIView):
    # GET: students. POST: staff only (students could create events before).
    authentication_classes = [IsAuthenticated]
    permission_classes = [EventPermission]
    serializer_class = EventSerializer

    def get_queryset(self):
        student = self.request.user
        return Event.objects.filter(
                year=student.klass.year, 
                department=student.klass.department, 
                date__gt=datetime.now()
            ).order_by('date')
    
    def create(self, request, *args, **kwargs):
        try:
            title = request.data.get('title')
            date = request.data.get('date')
            description = request.data.get('description')
            year = request.data.get('year')
            department = request.data.get('department')
            Event.objects.create(
                title=title,
                date=date,
                description=description,
                year=year,
                department=department,
            )
            return Response({'detail' : 'Success'}, status=status.HTTP_201_CREATED)
        except:
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)


class FeedbackAPIView(generics.CreateAPIView, generics.RetrieveAPIView):
    # POST: students of the subject's class. GET: the staff member teaching it.
    # (Before: any student could read every comment of every subject.)
    authentication_classes = [IsAuthenticated]
    permission_classes = [FeedbackPermission]

    def create(self, request, *args, **kwargs):
        try:
            subjectID = request.data.get("subjectID")
            comment = request.data.get("comment")
            rating = request.data.get("rating")
            subject = get_subject_or_403(request.user, subjectID)
            Feedback.objects.create(
                    subject=subject, 
                    comment=comment,
                    rating=rating
                )
            return Response({'detail' : 'Success'}, status=status.HTTP_201_CREATED)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
    
    def get(self, request, *args, **kwargs):
        try:
            subjectID = self.kwargs.get('subjectID')
            get_subject_or_403(request.user, subjectID, teaching=True)
            response = {}
            queryset = Feedback.objects.filter(subject__id=subjectID)
            average = queryset.aggregate(Avg('rating'))
            response['overall_rating'] = average['rating__avg']
            response['feedback']=[]
            text=""
            for i, feedback in enumerate(queryset, start=1):
                response['feedback'].append({
                    "rating": feedback.rating,
                    "comment": feedback.comment,
                })
                text = text + f" {i}. " + (feedback.comment or "")
            text = text + "\n\n Summarize these feedbacks for the subject"
            response['summary'] = None
            if response['feedback']:
                # The feedback itself must not depend on the AI summary succeeding.
                try:
                    response['summary'] = ask_gemini(text)
                except AIUnavailable:
                    response['summary_unavailable'] = AI_UNAVAILABLE
            return Response(response, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)


class InteractionAPIView(generics.ListCreateAPIView):
    # GET: people who belong to the subject (and admins).
    # POST: the camera service with X-Device-Key (it needed no auth at all before).
    authentication_classes = DEVICE_OR_USER
    permission_classes = [InteractionPermission]
    serializer_class = InteractionSerializer

    def get_queryset(self):
        subject_id = self.kwargs.get('subjectID')
        get_subject_or_403(self.request.user, subject_id)
        return Interaction.objects.filter(subject=subject_id).order_by('-date')

    def create(self, request, *args, **kwargs):
        if not settings.VISION_ENABLED:
            return Response({'detail': 'Classroom analytics are paused on this server (VISION_ENABLED=False).'},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            time = request.data.get('start_time')
            subject = Subject.objects.get(id=request.data.get('subject'))
            zip_file = request.FILES.get("zip_file")
            if zip_file is None:
                return Response({'detail': 'zip_file is required'}, status=status.HTTP_400_BAD_REQUEST)
            extract_dir = os.path.join(settings.MEDIA_ROOT, f"zips/extracted_{uuid4().hex}")
            os.makedirs(extract_dir, exist_ok=True)
            try:
                with zipfile.ZipFile(BytesIO(zip_file.read()), 'r') as zip_ref:
                    zip_ref.extractall(extract_dir)
                threading.Thread(target=InteractionML.mark_interaction, args=(subject, extract_dir, time)).start()
            except Exception as e:
                print(f"Error extracting zip file: {e}")

            return Response({'detail' : 'Success'}, status=status.HTTP_201_CREATED)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
        


class ChatBotAPIView(APIView):
    # Login required: anonymous callers could burn the paid Gemini/YouTube quota
    # and read any course PDF by id.
    authentication_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        try:
            fileID = request.data.get('fileID')
            question =request.data.get('question')
            if fileID == 'general':
                text = '''
                    # Give me answer for this question.
                    \n Dont add custom formatting such as ** or something. Dont bold any heading.
                    \n Question: ''' + question
                response = ask_gemini(text)
                video_map = youtube_links(question)

                return Response({'detail' : response, 'resources' : video_map}, status=status.HTTP_200_OK)
            else:
                try:
                    material = Material.objects.get(id=fileID)
                except (Material.DoesNotExist, ValueError, TypeError):
                    raise NotFound("Material not found")
                if material.subject is None:
                    raise NotFound("Material not found")
                get_subject_or_403(request.user, material.subject_id)
                file_path = material.file.path
                text=FeatureHelper.extract_text_from_pdf(file_path)
                text =  text +"\n" + "From the contents, give me the answer for : " + question
                response = ask_gemini(text)
                video_map = youtube_links(question + " " + response)
                return Response({'detail' : response, 'resources' : video_map}, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
        

class NotificationAPIView(APIView):
    # emergency: admin page or device. panic/unauthorized: hardware or admin.
    # All three could be triggered by anyone on the internet before.
    authentication_classes = DEVICE_OR_USER
    permission_classes = [NotificationPermission]

    def post(self, request, *args, **kwargs):
        try:
            action = self.kwargs.get('action')
            if action == 'emergency':
                student_tokens = Student.objects.exclude(fcm_token__isnull=True).values_list('fcm_token', flat=True)
                staff_tokens = Staff.objects.exclude(fcm_token__isnull=True).values_list('fcm_token', flat=True)
                admin_tokens = Admin.objects.exclude(fcm_token__isnull=True).values_list('fcm_token', flat=True)
                fcm_tokens = list(student_tokens) + list(staff_tokens) + list(admin_tokens)
                FeatureHelper.send_multicast_push_notification(fcm_tokens, "Emergency!!", request.data.get('message'))
            elif action == 'unauthorized':
                admin_tokens = list(Admin.objects.exclude(fcm_token__isnull=True).values_list('fcm_token', flat=True))
                FeatureHelper.send_multicast_push_notification(admin_tokens, "Alert! Unauthorized Access!!", request.data.get('message'))
            elif action == 'panic':
                admin_tokens = list(Admin.objects.exclude(fcm_token__isnull=True).values_list('fcm_token', flat=True))
                panic_btn = PanicBtnMapping.objects.get(btn_id=request.data.get('btn_id'))
                FeatureHelper.send_multicast_push_notification(admin_tokens, "Alert! Panic button pressed!!", f"Class {panic_btn.klass} panic btn has been triggered !!")
            else:
                return Response({'detail' : 'Invalid notification url'}, status=status.HTTP_400_BAD_REQUEST)
            return Response({'detail' : 'Notification sent successfully'}, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)



class ResourceCreationAPIView(APIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsAdminOnly]

    def get(self, request, *args, **kwargs):
        try:
            return Response(dict(RESOURCE_TYPES), status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)

    def post(self, request, *args, **kwargs):
        serializer = ResourceSerializer(data=request.data)
        if serializer.is_valid():
            resource = serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)



class ResourceAPIView(APIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [ResourcePermission]
    
    def get(self, request, *args, **kwargs):
        try:
            if request.user.user_type == 'staff':
                available_resources = Resource.objects.filter(needs_service=False).filter(
                    id__in=Subquery(
                        Resource.objects.filter(
                            needs_service=False, resource_type=OuterRef('resource_type')
                        ).order_by('id').values('id')[:1]
                    )
                )   
                
                return Response(ResourceListSerializer(available_resources, many=True).data, status=status.HTTP_200_OK)
            else:
                available_resources = Resource.objects.all()
                return Response(ResourceSerializer(available_resources, many=True).data, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
    
    def post(self, request, *args, **kwargs):
        try:
            user = self.request.user
            resource_type = request.data.get('resource_type')
            start_time = request.data.get('start_time')
            end_time = request.data.get('end_time')

            start_time = datetime.strptime(start_time, "%Y-%m-%d %H:%M:%S")
            end_time = datetime.strptime(end_time, "%Y-%m-%d %H:%M:%S")

            resources = Resource.objects.filter(
                needs_service=False,
                resource_type=resource_type
            ).exclude(
                usage_history__usage_start_time__lt=end_time,
                usage_history__usage_end_time__gt=start_time 
            ).order_by('cumulative_usage_time')
            if resources.count() > 0:
                resource = resources.first()
                UsageHistory(
                    resource=resource,
                    user = user,
                    booking_date = datetime.now().date(),
                    usage_start_time = start_time,
                    usage_end_time = end_time,
                ).save()
                return Response({'detail' : 'Resource booked successfully'}, status=status.HTTP_201_CREATED)
            else:
                return Response({'detail' : 'Resource not available during the time specified'}, status=status.HTTP_400_BAD_REQUEST)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
        
    def patch(self, request, *args, **kwargs):
        try:
            resource = Resource.objects.get(id=self.kwargs.get('id'))
            resource.reset_after_service()
            return Response(ResourceSerializer(resource).data, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
        

class UsageHistoryAPIView(generics.ListAPIView, generics.UpdateAPIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [UsageHistoryPermission]
    serializer_class = UsageHistorySerializer
    
    def list(self, request, *args, **kwargs):
        try:
            if request.user.user_type == 'staff':
                queryset = UsageHistory.objects.filter(user=self.request.user)
                data = self.get_serializer(queryset, many=True).data
            else:
                queryset = UsageHistory.objects.all()
                data = UsageHistoryMasterSerializer(queryset, many=True).data
            return Response(data, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
        
    
    def update(self, request, *args, **kwargs):
        try:
            usage_history_id = self.kwargs.get('id')
            try:
                usage_history = UsageHistory.objects.get(id=usage_history_id, user=request.user)
            except UsageHistory.DoesNotExist:
                raise NotFound("Booking not found")
            usage_history.submitted=True
            usage_history.save()
            return Response(UsageHistorySerializer(usage_history).data, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
