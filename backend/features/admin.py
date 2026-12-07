from django.contrib import admin

# from HacktivateBackend.features.views import InteractionAPIView
from .models import *

class TimeTableAdmin(admin.ModelAdmin):
    list_display = ['day', 'time', 'subject']
    list_filter = ['day','subject__klass']
    search_fields = ['day', 'subject']

admin.site.register(Timetable, TimeTableAdmin)


admin.site.register(Event)

class FeedBackAdmin(admin.ModelAdmin):
    list_display = ['subject', 'rating']
    list_filter = ['subject', 'subject__klass']

admin.site.register(Feedback, FeedBackAdmin)


class InteractionAdmin(admin.ModelAdmin):
    list_display = ['date', 'subject', 'reading_count', 'writing_count', 'hand_raising_count', 'percentile']
    list_filter = ['subject__klass']

admin.site.register(Interaction, InteractionAdmin)


class ResourceAdmin(admin.ModelAdmin):
    list_display = ['name', 'resource_type', 'cumulative_usage_time', 'is_room', 'needs_service']
    search_fields = ['name', 'resource_type']
    list_filter = ['resource_type', 'needs_service', 'is_room']

admin.site.register(Resource, ResourceAdmin)

class UsageHistoryAdmin(admin.ModelAdmin):
    list_display = ['resource', 'user', 'usage_start_time', 'usage_end_time', 'submitted']
    search_fields = ['resource__name']
    list_filter = ['usage_start_time', 'resource__resource_type']

admin.site.register(UsageHistory, UsageHistoryAdmin)

admin.site.register(PanicBtnMapping)