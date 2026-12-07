from rest_framework import generics
from rest_framework.exceptions import APIException, NotFound, PermissionDenied
from utils.attendance_ml import *
from .serializers import *
from rest_framework import status
from user_manager.authentication import *
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from features.models import Timetable
from openpyxl import Workbook, load_workbook
from rest_framework.views import APIView
from django.http import HttpResponse
from django.utils.timezone import now, localtime
import os
from uuid import uuid4
from io import BytesIO
import zipfile
import threading


class AttendanceAPIView(APIView):
    # GET: student JWT.  POST OD: staff JWT.  POST video/camera: X-Device-Key.
    # (POST used to skip authentication entirely.)
    authentication_classes = DEVICE_OR_USER
    permission_classes = [AttendancePermission]
    

    def get(self, request, *args, **kwargs):
        try:
            student = self.request.user
            date = self.kwargs.get('action')
            if date is not None:
                queryset = Attendance.objects.filter(student=student, date=date)
                serializer = AttendanceSerializer(queryset, many=True)
                return Response(serializer.data, status=status.HTTP_200_OK)
            else:
                queryset = Attendance.objects.filter(student=student)
                subjects = Subject.objects.filter(klass=student.klass)
                response ={}
                for subject in subjects:
                    attendance = queryset.filter(subject=subject)
                    response[subject.title] = {
                        "total": attendance.count(),
                        "present": attendance.filter(status=1).count(),
                        "absent": attendance.filter(status=0).count(),
                        "OD" : attendance.filter(status=2).count()
                    }

                return Response(response, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail': 'Invalid Details'}, status=status.HTTP_400_BAD_REQUEST)

    def post(self, request, *args, **kwargs):
        if self.kwargs.get('action') in ('video', 'camera') and not settings.VISION_ENABLED:
            return Response({'detail': 'Face recognition is paused on this server (VISION_ENABLED=False).'},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            if self.kwargs.get('action') == 'video':
                date =  datetime.strptime(request.data.get('date'), '%Y-%m-%d').date()
                day = date.isoweekday()
                subject_id = request.data.get('subject')
                subject = Subject.objects.get(id=subject_id)
                try:
                    slot = Timetable.objects.get(subject=subject, day=day)
                    video_file = request.FILES.get('video')
                    if video_file is None:
                        return Response({'detail': 'video is required'}, status=status.HTTP_400_BAD_REQUEST)
                    video_path = os.path.join(settings.MEDIA_ROOT, f"temp_videos/{video_file.name}_{slot.id}_{uuid4().hex}")
                    os.makedirs(os.path.dirname(video_path), exist_ok=True)

                    with open(video_path, 'wb') as f:
                        for chunk in video_file.chunks():
                            f.write(chunk)
                    threading.Thread(target=AttendanceML.get_rollno_from_video, args=(slot, video_path, date)).start()
                except Timetable.DoesNotExist:
                    return Response({'detail' : 'Invalid Timetable'}, status=status.HTTP_400_BAD_REQUEST)
            elif self.kwargs.get('action') == 'camera':
                subject = Subject.objects.get(id=request.data.get("subject"))
                start_time = request.data.get("start_time")
                zip_file = request.FILES.get("zip_file")
                if zip_file is None:  # used to answer 201 "Success" with nothing processed
                    return Response({'detail': 'zip_file is required'}, status=status.HTTP_400_BAD_REQUEST)
                extract_dir = os.path.join(settings.MEDIA_ROOT, f"zips/extracted_{uuid4().hex}")
                os.makedirs(extract_dir, exist_ok=True)
                try:
                    with zipfile.ZipFile(BytesIO(zip_file.read()), 'r') as zip_ref:
                        zip_ref.extractall(extract_dir)
                    threading.Thread(target=AttendanceML.get_rollno_from_photos, args=(subject, extract_dir, start_time)).start()
                except Exception as e:
                    print(f"Error extracting zip file: {e}")
            elif self.kwargs.get('action') == 'OD':
                date =  datetime.strptime(request.data.get('date'), '%Y-%m-%d').date()
                day = date.isoweekday()
                subject_id = request.data.get('subject')
                # only the staff member who teaches the subject may grant OD
                subject = get_subject_or_403(request.user, subject_id, teaching=True)
                try:
                    slot = Timetable.objects.get(subject=subject, day=day)
                except Timetable.DoesNotExist:
                    return Response({'detail' : 'Invalid Timetable'}, status=status.HTTP_400_BAD_REQUEST)
                try:
                    student = Student.objects.get(rollno=request.data.get('rollno'), klass=subject.klass)
                except Student.DoesNotExist:
                    return Response({'detail' : 'Invalid Rollno'}, status=status.HTTP_400_BAD_REQUEST)
                # status goes in defaults: it used to be part of the lookup, so an
                # existing "Absent" row made this crash on the unique constraint.
                Attendance.objects.update_or_create(
                    student = student,
                    subject = slot.subject,
                    date = date,
                    defaults = {'status': 2},
                )
            else:
                return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)
            return Response({'detail' : 'Success'}, status=status.HTTP_201_CREATED)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail': 'Invalid Details'}, status=status.HTTP_400_BAD_REQUEST)
        

class SubjectAtendancceAPI(generics.ListAPIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsStaffOnly]

    def list(self, request, *args, **kwargs):
        try:
            subjectID = self.kwargs.get('subjectID')
            subject = get_subject_or_403(request.user, subjectID, teaching=True)
            date = self.kwargs.get('date')
            if date is None:
                queryset = Attendance.objects.filter(subject=subject).order_by('-date')
                students = Student.objects.filter(klass=subject.klass)
                now = timezone.now()
                response = {}
                data = []
                history = []
                for student in students:
                    totalquery = queryset.filter(student=student)
                    data.append({
                        "rollno" : student.rollno,
                        "name": student.name,
                        "present": totalquery.filter(status=1).count(),
                        "absent": totalquery.filter(status=0).count(),
                        "OD": totalquery.filter(status=2).count(),
                    })
                for i in range(15):
                    date_for_history = now - timedelta(days=i)
                    daily_total = queryset.filter(date=date_for_history.date())

                    history.append({
                        'date': date_for_history.date(),
                        'present': daily_total.filter(status=1).count(),
                        'absent': daily_total.filter(status=0).count(),
                        'OD': daily_total.filter(status=2).count(),
                    })
                response['data']=data
                response['total'] = queryset.filter(student=students.first()).count()
                response['history'] = history
                return Response(response, status=status.HTTP_200_OK)    
            else:
                queryset = Attendance.objects.filter(subject=subject, date=date)
                response = []
                for i in queryset:
                    response.append({
                        "rollno": i.student.rollno,
                        "name": i.student.name,
                        "status": i.get_status_display(),
                    })
                return Response(response, status=status.HTTP_200_OK)

        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail': 'Invalid Details'}, status=status.HTTP_400_BAD_REQUEST)



class MarkAPIView(generics.ListAPIView, generics.UpdateAPIView):
    """GET   mark/<subject_id>/ : students get their own marks; staff get the
                                class's marks for a subject they teach.
    PATCH mark/<mark_id>/    : staff only, and only marks of subjects they teach.
    (Students could previously PATCH any mark, including their own.)"""
    authentication_classes=[IsAuthenticated]
    permission_classes = [MarkPermission]
    serializer_class=MarkSerializer
    lookup_field='id'

    def get_queryset(self):
        user = self.request.user
        id=self.kwargs.get('id')
        if self.request.method=='GET':
            if user.user_type == "student":
                return Mark.objects.filter(student=user, subject__id=id)
            get_subject_or_403(user, id, teaching=True)
            return Mark.objects.filter(subject__id=id)
        # writes: a mark of another staff member's subject is simply "not found"
        return Mark.objects.filter(id=id, subject__staff=user)
    

class ExcelMarkAPIView(APIView):
    # Teaching staff only (students could upload a marks sheet before).
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsStaffOnly]
    parser_classes = [MultiPartParser]

    def get(self, request, *args, **kwargs):
        klass = get_subject_or_403(request.user, self.kwargs.get('id'), teaching=True).klass
        students = Student.objects.filter(klass=klass).order_by('rollno')
        workbook = Workbook()
        worksheet = workbook.active
        worksheet.title = str(klass)
        worksheet.append(["Roll No", "Name", "Mark"])
        for student in students:
            worksheet.append([student.rollno, student.name])
        response = HttpResponse(
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        response["Content-Disposition"] = 'attachment; filename="mark.xlsx"'
        workbook.save(response)
        return response
    
    def patch(self, request, *args, **kwargs):
        subject_id = self.kwargs.get("id")
        exam = request.data.get('exam')
        total = request.data.get('total')
        subject = get_subject_or_403(request.user, subject_id, teaching=True)
        if exam not in ("CAT 1", "CAT 2", "CAT 3", "SEM"):
            return Response({"detail": "exam must be one of CAT 1, CAT 2, CAT 3, SEM"}, status=400)
        file_obj = request.FILES.get("file")

        if not file_obj:
            return Response({"detail": "No file uploaded."}, status=400)

        try:
            workbook = load_workbook(file_obj)
            worksheet = workbook.active
        except Exception as e:
            return Response({"detail": f"Invalid file format: {e}"}, status=400)

        for row in worksheet.iter_rows(min_row=2, values_only=True):
            rollno, _, secured = row
            try:
                mark = Mark.objects.get(student__rollno=rollno, subject=subject, exam=exam)
                mark.total = total
                mark.secured = secured
                mark.save()
            except:
                continue
        return Response({"detail": "Marks updated successfully."}, status=200)


class MaterialAPIView(generics.ListCreateAPIView, generics.DestroyAPIView):
    """GET/POST material/<subject_id>/ ; DELETE material/<material_id>/.
    Upload and delete: the teaching staff member only (any student could do
    both before)."""
    authentication_classes=[IsAuthenticated]
    permission_classes = [MaterialPermission]
    serializer_class=MaterialSerializer
    parser_classes = (MultiPartParser, FormParser)

    def get_object(self):
        try:
            material = Material.objects.select_related('subject').get(id=self.kwargs.get('id'))
        except Material.DoesNotExist:
            raise NotFound("Material not found")
        if material.subject is None or material.subject.staff_id != self.request.user.pk:
            raise PermissionDenied("Only the staff member teaching this subject can delete it.")
        return material

    def get_queryset(self):
        subjectID=self.kwargs.get('id')
        user=self.request.user
        get_subject_or_403(user, subjectID)
        if user.user_type == "student":
            return Material.objects.filter(subject__id=subjectID, category=user.category)
        else:
            return Material.objects.filter(subject__id=subjectID)
    
    def create(self, request, *args, **kwargs):
        try:
            subjectID=self.kwargs.get('id')
            subject = get_subject_or_403(request.user, subjectID, teaching=True)
            material = Material(
                    file=request.FILES.get('file'), 
                    category=request.data.get('category'), 
                    name=request.data.get('name'), 
                    subject=subject
                )
            material.save()
            return Response({'detail': 'Success'}, status=status.HTTP_201_CREATED)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail': 'Invalid Details'}, status=status.HTTP_400_BAD_REQUEST)
        

class HomeworkAPIView(generics.ListCreateAPIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [HomeWorkPermission]
    serializer_class = HomeworkSerializer

    def get_queryset(self):
        subject_id = self.kwargs.get('id')
        get_subject_or_403(self.request.user, subject_id)
        return Homework.objects.filter(subject__id=subject_id)

    def perform_create(self, serializer):
        subject = serializer.validated_data['subject']
        get_subject_or_403(self.request.user, subject.id, teaching=True)
        serializer.save()
    
    
class HomeworkSubmissionAPI(generics.ListCreateAPIView, generics.UpdateAPIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [HomeWorkSubmissionPermission]
    serializer_class = HomeworkSubmissionSerializer
    lookup_field = 'id'
    queryset = HomeworkSubmission.objects.all()

    def list(self, request, *args, **kwargs):
        user = self.request.user
        homework=self.kwargs.get('id')
        try:
            hw = Homework.objects.get(id=homework)
        except (Homework.DoesNotExist, ValueError, TypeError):
            raise NotFound("Homework not found")
        get_subject_or_403(user, hw.subject_id)
        queryset = self.get_queryset().filter(homework__id=homework)
        if user.user_type == 'student':
            queryset = queryset.filter(student=user)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def perform_create(self, serializer):
        # a student can only submit homework of their own class
        get_subject_or_403(self.request.user, serializer.validated_data['homework'].subject_id)
        serializer.save()

    def update(self, request, *args, **kwargs):
        # Staff may grade only submissions of subjects they teach, and may only
        # change grade/feedback (not the student's file or timestamps).
        try:
            submission = HomeworkSubmission.objects.select_related('homework__subject').get(
                id=self.kwargs.get('id'), homework__subject__staff=request.user)
        except (HomeworkSubmission.DoesNotExist, ValueError, TypeError):
            raise NotFound("Submission not found")
        data = {k: request.data[k] for k in ('grade', 'feedback') if k in request.data}
        serializer = self.get_serializer(submission, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)
    

class SubjectImageAPIView(APIView):
    # POST comes from the classroom camera (X-Device-Key) or staff.
    authentication_classes = DEVICE_OR_USER
    permission_classes = [SubjectImagePermission]

    def get(self, request, *args, **kwargs):
        id=self.kwargs.get('id')
        get_subject_or_403(request.user, id)
        queryset = SubjectImage.objects.filter(subject=id).order_by('-captured_at')
        serializer = SubjectImageSerializer(queryset, many=True, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def post(self, request, *args, **kwargs):
        try:
            current_time = localtime(now()).time()
            day = now().isoweekday()
            klass = request.data.get('class')
            splitted = klass.split()
            klass_instance = Klass.objects.get(year=splitted[0], department=splitted[1], section=splitted[2])
            queryset = Timetable.objects.filter(subject__klass=klass_instance, day=day).order_by('-time')
            for slot in queryset:
                if slot.time < current_time:
                    SubjectImage.objects.create(
                        subject=slot.subject,
                        image=request.FILES.get('image')
                    )
                    return Response({'detail': 'Success'}, status=status.HTTP_201_CREATED)
            return Response({'detail': 'Timetable not found'}, status=status.HTTP_400_BAD_REQUEST)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail': 'Invalid Details'}, status=status.HTTP_400_BAD_REQUEST)
        

    
class DoubtAPIView(APIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [DoubtPermission]

    def get(self, request, *args, **kwargs):
        try:
            subject_id = self.kwargs.get('id')
            doubt_type = self.kwargs.get('type')
            is_personal = doubt_type == 'personal'
            get_subject_or_403(self.request.user, subject_id)
            if is_personal:
                if self.request.user.user_type == 'staff':
                    queryset = Doubt.objects.filter(subject__id=subject_id, doubt_type=1).order_by('-created_at')
                else:
                    queryset = Doubt.objects.filter(subject__id=subject_id, student=self.request.user, doubt_type=1).order_by('-created_at')
            else:
                queryset = Doubt.objects.filter(subject__id=subject_id, doubt_type=2).order_by('-created_at') 
            return Response(DoubtSerializer(queryset, many=True, context={'request': request}).data, status=status.HTTP_200_OK)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)
        
    def post(self, request, *args, **kwargs):
        try:
            subject_id = self.kwargs.get('id')
            doubt_type = self.kwargs.get('type')
            is_personal = doubt_type == 'personal'
            subject = get_subject_or_403(self.request.user, subject_id)
            question=request.data.get('question')
            Doubt.objects.create(
                student=self.request.user,
                subject=subject,
                doubt_type = 1 if is_personal else 2,
                question=question
            )
            token = subject.staff.fcm_token
            if token:
                FeatureHelper.send_push_notification(token, f'Doubt in {str(subject)}', question)
            
            return Response({'detail' : 'Success'}, status=status.HTTP_201_CREATED)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)


class AnswerAPIView(generics.ListCreateAPIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsStaffOrStudentOnly]
    serializer_class = AnswerSerializer
    
    def _doubt(self):
        """The doubt, if the caller may see it: personal doubts belong to the
        asking student and the teaching staff; common doubts to the class."""
        try:
            doubt = Doubt.objects.select_related('subject').get(id=self.kwargs.get('id'))
        except (Doubt.DoesNotExist, ValueError, TypeError):
            raise NotFound("Doubt not found")
        user = self.request.user
        get_subject_or_403(user, doubt.subject_id)
        if doubt.doubt_type == 1 and user.user_type == 'student' and doubt.student_id != user.pk:
            raise PermissionDenied("This is another student's personal doubt.")
        return doubt

    def get_queryset(self):
        return Answer.objects.filter(doubt=self._doubt())
    
    def create(self, request, *args, **kwargs):
        try:
            user = self.request.user
            doubt = self._doubt()
            if user.user_type == 'student':
                Answer.objects.create(
                    doubt=doubt,
                    student_author=user,
                    content=request.data.get('content'),
                )
            else:
                Answer.objects.create(
                    doubt=doubt,
                    staff_author=user,
                    content=request.data.get('content'),
                )
            return Response({'detail' : 'Success'}, status=status.HTTP_201_CREATED)
        except APIException:
            raise
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid details'}, status=status.HTTP_400_BAD_REQUEST)