from django.urls import path 
from .views import *

urlpatterns = [
    path("timetable/<int:day>/", TimetableAPIView.as_view()),
    path("events/", EventAPIView.as_view()),

    path("feedback/", FeedbackAPIView.as_view()),
    path("feedback/<int:subjectID>/", FeedbackAPIView.as_view()),
    
    path("interaction/", InteractionAPIView.as_view()),
    path("interaction/<int:subjectID>/", InteractionAPIView.as_view()),
    
    path("query/", ChatBotAPIView.as_view()),
    
    path("notification/<str:action>/", NotificationAPIView.as_view()),
    
    path("resource-creation/", ResourceCreationAPIView.as_view()),

    path("resource/", ResourceAPIView.as_view()),
    path("resource/<int:id>/", ResourceAPIView.as_view()),
    
    path("resource-usage/", UsageHistoryAPIView.as_view()),
    path("resource-usage/<int:id>/", UsageHistoryAPIView.as_view()),

]