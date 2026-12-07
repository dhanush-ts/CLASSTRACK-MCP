from django.contrib import admin
from .models import *


class AttendanceAdmin(admin.ModelAdmin):
    list_filter = ['subject__klass', 'student', 'date', 'subject']

admin.site.register(Attendance, AttendanceAdmin)


class MarkAdmin(admin.ModelAdmin):
    list_filter = ['subject__klass', 'subject', 'exam']
    list_display = ['student', 'subject', 'exam', 'secured', 'total']

admin.site.register(Mark, MarkAdmin)

admin.site.register(Material)


class HomeworkAdmin(admin.ModelAdmin):
    list_display = ['title', 'due_at', 'subject']
    list_filter = ['subject']

admin.site.register(Homework, HomeworkAdmin)


class HomeworkSubmissionAdmin(admin.ModelAdmin):
    list_display = ['homework', 'student', 'submitted_at']
    list_filter = ['homework__subject']

admin.site.register(HomeworkSubmission, HomeworkSubmissionAdmin)

admin.site.register(SubjectImage)

admin.site.register(Doubt)
admin.site.register(Answer)