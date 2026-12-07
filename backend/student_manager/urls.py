from django.urls import path

from .views import *

urlpatterns = [

    path("attendance/", AttendanceAPIView.as_view()),
    path("attendance/<str:action>/", AttendanceAPIView.as_view()),

    path("sub-attendance/<int:subjectID>/overall/", SubjectAtendancceAPI.as_view()),
    path("sub-attendance/<int:subjectID>/<str:date>/", SubjectAtendancceAPI.as_view()),
    
    path("mark/<int:id>/", MarkAPIView.as_view()),
    path("mark/excel/<int:id>/", ExcelMarkAPIView.as_view()),

    path("material/<int:id>/", MaterialAPIView.as_view()),

    path("homework/", HomeworkAPIView.as_view()),
    path("homework/<int:id>/", HomeworkAPIView.as_view()),
    path("homework-submission/", HomeworkSubmissionAPI.as_view()),
    path("homework-submission/<int:id>/", HomeworkSubmissionAPI.as_view()),

    path("subject-image/", SubjectImageAPIView.as_view()),
    path("subject-image/<int:id>/", SubjectImageAPIView.as_view()),

    path("doubt/<int:id>/<str:type>/", DoubtAPIView.as_view()),
    path("answer/<int:id>/", AnswerAPIView.as_view())
]