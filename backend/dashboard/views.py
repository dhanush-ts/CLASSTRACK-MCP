from rest_framework.views import APIView
from rest_framework import status
from rest_framework.response import Response
from user_manager.serializers import StudentMasterSerializer
from .serializers import *
from features.models import *
from user_manager.models import Klass
from django.db.models import Avg, Q
from user_manager.authentication import IsAuthenticated, IsAdminOnly

class TopStatsAPIView(APIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsAdminOnly]

    def get(self, request):
        try:
            subjects_data = Subject.objects.annotate(avg_rating=Avg('feedback__rating'), avg_interaction=Avg('interaction__percentile')).order_by('avg_rating')
            subject_ratings = subjects_data.filter(~Q(avg_rating=None)).order_by('avg_rating')
            interation_ratings = subjects_data.filter(~Q(avg_interaction=None)).order_by('avg_interaction')
            departments_avg_marks = (
                Klass.objects
                .values('department')
                .annotate(
                    avg_marks=Avg('subject__mark__secured', filter=Q(subject__mark__secured__gt=0))
                )
            )
            top_3_departments = departments_avg_marks.order_by('-avg_marks')[:3]
            least_3_departments = departments_avg_marks.order_by('avg_marks')[:3]

            exam_wise_dept_avg_mark = (
                Klass.objects
                .values('department')
                .annotate(
                    avg_cat1_marks=Avg('subject__mark__secured', filter=Q(subject__mark__exam='CAT 1', subject__mark__secured__gt=0)),
                    avg_cat2_marks=Avg('subject__mark__secured', filter=Q(subject__mark__exam='CAT 2', subject__mark__secured__gt=0)),
                    avg_cat3_marks=Avg('subject__mark__secured', filter=Q(subject__mark__exam='CAT 3', subject__mark__secured__gt=0))
                )
            )
            return Response({   
                "highest_rated": TopRatingSerializer(subject_ratings[::-1][:5], many=True).data,
                "lowest_rated": TopRatingSerializer(subject_ratings[:5], many=True).data,
                "highest_interacted": TopInteractionSerializer(interation_ratings[::-1][:5], many=True).data,
                "lowest_interacted": TopInteractionSerializer(interation_ratings[:5], many=True).data,
                "top_3_departments": top_3_departments,
                "least_3_departments": least_3_departments,
                "exam_wise_dept_avg_mark": exam_wise_dept_avg_mark,
            }, status=status.HTTP_200_OK)
        
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)


class KlassStatsAPIView(APIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsAdminOnly]

    def get(self, request, *args, **kwargs):
        try:
            klass_id = self.kwargs.get('id')

            if klass_id == 'classes':
                queryset = Klass.objects.all()
                return Response(KlassSerializer(queryset, many=True).data, status=status.HTTP_200_OK)

            subjects = Subject.objects.filter(klass=klass_id).select_related('staff')

            students = (
                Student.objects
                .filter(klass=klass_id)
                .annotate(
                    avg_marks=Avg('mark__secured')
                )
            )

            subject_details = []
            for subject in subjects:
                total_classes = Attendance.objects.filter(subject=subject)
                present_classes = total_classes.filter(status__in=[1, 2]).count()
                attendance_percentage = (present_classes / total_classes.count() * 100) if total_classes.count() > 0 else 0
                subject_data = {
                    "subject_code": subject.code,
                    "subject_title": subject.title,
                    "staff_code": subject.staff.id,
                    "staff_name": subject.staff.name,
                    "avg_cat1_mark": subject.mark_set.filter(exam='CAT 1').aggregate(Avg('secured'))['secured__avg'] or 0,
                    "avg_cat2_mark": subject.mark_set.filter(exam='CAT 2').aggregate(Avg('secured'))['secured__avg'] or 0,
                    "avg_cat3_mark": subject.mark_set.filter(exam='CAT 3').aggregate(Avg('secured'))['secured__avg'] or 0,
                    "avg_interactivity": subject.interaction_set.aggregate(Avg('percentile'))['percentile__avg'] or 0,
                    "avg_attendance_percent": round(attendance_percentage, 2),
                }
                subject_details.append(subject_data)

            return Response({
                "subjects": subject_details,
                "students": [
                    {
                        "name": student.name,
                        "rollno": student.rollno,
                        "average_mark": student.avg_marks
                    }
                    for student in students
                ]
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)
    

class StudentStatsAPIView(APIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsAdminOnly]
     
    def get(self, request, *args, **kwargs):
        try:
            rollno = self.kwargs.get('id')

            if not rollno:
                return Response({"error": "Roll number is required."}, status=status.HTTP_400_BAD_REQUEST)
            try:
                student = Student.objects.get(rollno=rollno)
            except Student.DoesNotExist:
                return Response({"error": "Student not found."}, status=status.HTTP_404_NOT_FOUND)
            
            student_profile = StudentMasterSerializer(student).data
            subjects = Subject.objects.filter(klass=student.klass)
            subject_details = []

            for subject in subjects:
                marks = Mark.objects.filter(student=student, subject=subject)
                cat1_mark = marks.filter(exam='CAT 1').first()
                cat2_mark = marks.filter(exam='CAT 2').first()
                cat3_mark = marks.filter(exam='CAT 3').first()

                attendance = Attendance.objects.filter(student=student, subject=subject)
                total_classes = attendance.count()
                present_classes = attendance.filter(status__in=[1, 2]).count()
                attendance_percentage = (present_classes / total_classes * 100) if total_classes > 0 else 0
                subject_detail = {
                    "subject_code": subject.code,
                    "subject_title": subject.title,
                    "staff_code": subject.staff.id,
                    "staff_name": subject.staff.name,
                    'cat1_mark': cat1_mark.secured if cat1_mark else None,
                    'cat2_mark': cat2_mark.secured if cat2_mark else None,
                    'cat3_mark': cat3_mark.secured if cat3_mark else None,
                    'attendance_percent': attendance_percentage,
                }

                subject_details.append(subject_detail)

            return Response({
                'profile': student_profile,
                'subject_stat': subject_details,
            }, status=status.HTTP_200_OK)
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)

    def post(self, request, *args, **kwargs):
        try:
            serializer = SearchQuerySerializer(data=request.data)
            if not serializer.is_valid():
                return Response({"error": "Invalid input data."}, status=status.HTTP_400_BAD_REQUEST)

            rollno = serializer.validated_data.get('rollno')
            name = serializer.validated_data.get('name')
            klass_id = serializer.validated_data.get('klass')

            query = Q()

            if rollno:
                query &= Q(rollno__icontains=rollno)
            if name:
                query &= Q(name__icontains=name)
            if klass_id:
                query &= Q(klass__id=klass_id)

            students = Student.objects.filter(query)
            student_data = StudentMasterSerializer(students, many=True).data
            return Response(student_data, status=status.HTTP_200_OK)
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)
        


class StaffStatsAPIView(APIView):
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsAdminOnly]

    def get(self, request, *args, **kwargs):
        try:
            subjects = Subject.objects.filter(staff__id=self.kwargs.get('id'))
            subject_details = []
            for subject in subjects:
                total_classes = Attendance.objects.filter(subject=subject)
                present_classes = total_classes.filter(status__in=[1, 2]).count()
                attendance_percentage = (present_classes / total_classes.count() * 100) if total_classes.count() > 0 else 0
                subject_data = {
                    "subject_code": subject.code,
                    "subject_title": subject.title,
                    "class": KlassSerializer(subject.klass).data,
                    "avg_cat1_mark": subject.mark_set.filter(exam='CAT 1').aggregate(Avg('secured'))['secured__avg'] or 0,
                    "avg_cat2_mark": subject.mark_set.filter(exam='CAT 2').aggregate(Avg('secured'))['secured__avg'] or 0,
                    "avg_cat3_mark": subject.mark_set.filter(exam='CAT 3').aggregate(Avg('secured'))['secured__avg'] or 0,
                    "avg_interactivity": subject.interaction_set.aggregate(Avg('percentile'))['percentile__avg'] or 0,
                    "avg_attendance_percent": round(attendance_percentage, 2),
                }
                subject_details.append(subject_data)
            return Response(subject_details, status=status.HTTP_200_OK)
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)

    def post(self, request, *args, **kwargs):
        try:
            serializer = StaffSearchQuerySerializer(data=request.data)
            if not serializer.is_valid():
                return Response({"error": "Invalid input data."}, status=status.HTTP_400_BAD_REQUEST)

            staff_id = serializer.validated_data.get('id')
            name = serializer.validated_data.get('name')
            query = Q()

            if staff_id:
                query &= Q(id__iexact=staff_id)
            if name:
                query &= Q(name__icontains=name)

            staff_members = Staff.objects.filter(query)
            staff_data = StaffSerializer(staff_members, many=True).data
            return Response(staff_data, status=status.HTTP_200_OK)
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid request'}, status=status.HTTP_400_BAD_REQUEST)
