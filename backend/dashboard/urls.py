from django.urls import path 
from .views import *

urlpatterns = [
    path("top-stats/", TopStatsAPIView.as_view()),
    path("class-stats/<str:id>/", KlassStatsAPIView.as_view()),
    path('student/search/', StudentStatsAPIView.as_view()),
    path('student/<int:id>/', StudentStatsAPIView.as_view()),
    path('staff/search/', StaffStatsAPIView.as_view()),
    path('staff/<str:id>/', StaffStatsAPIView.as_view())
]