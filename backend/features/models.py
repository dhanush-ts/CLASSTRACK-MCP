from django.db import models
from features.helper_functions import FeatureHelper
from user_manager.models import Admin, Klass, Staff, Subject
from datetime import datetime, timedelta


class Timetable(models.Model):
    day = models.PositiveSmallIntegerField(choices=[
        (1, "Monday"), 
        (2, "Tuesday"), 
        (3, "Wednesday"), 
        (4, "Thursday"), 
        (5, "Friday"),
        (6, "Saturday"),
        (7, "Sunday")
    ])
    time = models.TimeField()
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)

    class Meta:
        unique_together = ('day', 'time', 'subject')

    def __str__(self) -> str:
        return f"{self.day} - {self.time} - {self.subject}"


class Event(models.Model):
    title = models.CharField(max_length=255)
    date = models.DateField()
    description = models.TextField()
    year = models.PositiveSmallIntegerField(choices=[(x, x) for x in [1, 2, 3, 4]])
    department = models.CharField(max_length=10, choices=[(x, x) for x in ["CSE", "AIML", "AIDS", "IT", "ECE", "EEE", "MECH", "CIVIL"]])

    def __str__(self):
        return f"{self.title} - {self.year} - {self.department}"


class Feedback(models.Model):
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    rating = models.FloatField()
    comment = models.TextField(null=True, blank=True)

    def __str__(self):
        return f"{self.subject} - {self.rating}"


class Interaction(models.Model):
    date = models.DateField()
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    reading_count = models.PositiveSmallIntegerField()
    writing_count = models.PositiveSmallIntegerField()
    hand_raising_count = models.PositiveSmallIntegerField()
    percentile = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        unique_together = ('date', 'subject')

    def __str__(self) -> str:
        return f"{self.date} - {self.subject}"



RESOURCE_TYPES = [
    (1, 'Projector'),
    (2, 'Smart Board'),
    (3, 'Computer'),
    (4, 'Microphone'),
    (5, 'Classroom Speaker'),
    (6, 'Seminar Hall'),
    (7, 'Projector Classroom'),
]
class Resource(models.Model):

    name = models.CharField(max_length=255)
    resource_type = models.PositiveSmallIntegerField(choices=RESOURCE_TYPES)
    purchased_date = models.DateField(null=True, blank=True)
    is_room = models.BooleanField(default=False)
    max_usage_time_hours = models.PositiveIntegerField()
    cumulative_usage_time = models.DurationField(default=timedelta(0))
    needs_service = models.BooleanField(default=False)

    def add_usage_hours(self, usage_duration):
        self.cumulative_usage_time += usage_duration
        if self.cumulative_usage_time >= timedelta(hours=self.max_usage_time_hours):
            self.needs_service = True
        self.save()
        if self.needs_service:
            fcm_tokens = Admin.objects.filter(fcm_token__isnull=False).values_list('fcm_token', flat=True)
            FeatureHelper.send_multicast_push_notification(list(fcm_tokens), 'Service Needed !!', str(self) + " needs to be serviced after all the bookings are completed")

    def reset_after_service(self):
        self.cumulative_usage_time = timedelta(0)
        self.needs_service = False
        self.save()

    def __str__(self):
        return f"{self.name} ({self.get_resource_type_display()})"


class UsageHistory(models.Model):
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name='usage_history')
    user = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True)
    booking_date = models.DateField()
    usage_start_time = models.DateTimeField()
    usage_end_time = models.DateTimeField()
    submitted = models.BooleanField(blank=True, null=True)

    def __str__(self):
        return f"Usage of {self.resource.name} by {self.user.name}"

    def duration(self):
        return self.usage_end_time - self.usage_start_time
    
    def save(self, *args, **kwargs):
        if not self.pk:
            resource = self.resource
            resource.add_usage_hours(self.duration())
        super().save(*args, **kwargs)


class PanicBtnMapping(models.Model):
    klass = models.ForeignKey(Klass, on_delete=models.CASCADE)
    btn_id = models.CharField(max_length=10, unique=True)

    def __str__(self):
        return f"{self.klass} - {self.btn_id}"
    