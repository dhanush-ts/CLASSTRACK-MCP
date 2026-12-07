from django.db import models
from features.helper_functions import FeatureHelper
from user_manager.models import *
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.core.validators import MaxValueValidator
from django.utils import timezone

class Attendance(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    date = models.DateField()
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, null=True)
    status = models.PositiveSmallIntegerField(choices=[(2, "OD"), (1, "Present"), (0, "Absent")])

    class Meta:
        unique_together = ('student', 'date', 'subject')

    def __str__(self):
        return f"{self.student} - {self.date} - {self.subject} - {self.get_status_display()}"


class Mark(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    exam = models.CharField(max_length=10, choices=[(x, x) for x in ["CAT 1", "CAT 2", "CAT 3", "SEM"]])
    secured = models.PositiveSmallIntegerField(null=True, blank=True)
    total = models.PositiveSmallIntegerField(null=True, blank=True, default=100)

    class Meta:
        unique_together = ('student', 'subject', 'exam')

    def __str__(self):
        return f"{self.student} - {self.subject} - {self.exam} - {self.secured}"
    

@receiver(post_save, sender=Mark)
def mark_updated_handler(sender, instance:Mark, created, **kwargs):
    if not created and instance.student.fcm_token:
        FeatureHelper.send_push_notification(
            instance.student.fcm_token, 
            f"Mark Update - {instance.subject.title}", 
            f"Your {instance.exam} mark has been updated"
        )


class Material(models.Model):
    file = models.FileField(upload_to="materials/")
    name = models.CharField(max_length=255)
    subject = models.ForeignKey(Subject, on_delete=models.SET_NULL, null=True, blank=True)
    category = models.PositiveSmallIntegerField(choices=[
            (0, "Common"), 
            (1, "Weak Learner"), 
            (2, "Average"), 
            (3, "Good"), 
            (4, "Topper")
        ])
    
    def __unicode__(self):
        return self.subject
    
    def __str__(self) -> str:
        return f"{self.name} - {self.subject} - {self.category}"


@receiver(post_save, sender=Material)
def material_upload_handler(sender, instance: Material, created, **kwargs):
    if created:
        students = Student.objects.filter(klass=instance.subject.klass, fcm_token__isnull=False)
        fcm_tokens = list(students.values_list('fcm_token', flat=True))
        FeatureHelper.send_multicast_push_notification(
            fcm_tokens, 
            f"Material Uploaded for {instance.subject.title}", 
            instance.name
        )


class Homework(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField()
    assigned_date = models.DateTimeField(auto_now_add=True)
    due_at = models.DateTimeField()
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)

    def __str__(self):
        return f"{self.title} - {self.subject.title}"
    

@receiver(post_save, sender=Homework)
def homework_handler(sender, instance: Homework, created, **kwargs):
    if created:
        students = Student.objects.filter(klass=instance.subject.klass, fcm_token__isnull=False)
        fcm_tokens = list(students.values_list('fcm_token', flat=True))
        FeatureHelper.send_multicast_push_notification(
            fcm_tokens, 
            f"New Assignment: {instance.subject.title}", 
            instance.title
        )
    

class HomeworkSubmission(models.Model):
    homework = models.ForeignKey(Homework, on_delete=models.CASCADE)
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    submitted_file = models.FileField(upload_to='homework-submissions/', null=True, blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    is_late = models.BooleanField(default=False)
    grade = models.PositiveSmallIntegerField(
        null=True, 
        blank=True, 
        validators=[MaxValueValidator(10)]
    )
    feedback = models.TextField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.submitted_at:
            self.submitted_at = timezone.localtime(timezone.now())
        if self.submitted_at > self.homework.due_at:
            self.is_late = True
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.homework.title} - {self.student.rollno}"
    

class SubjectImage(models.Model):
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='images')
    captured_at = models.DateTimeField(auto_now_add=True)
    image = models.ImageField(upload_to='subject_images/')

    def __str__(self):
        return f"Image for {self.subject.title}"
    



class Doubt(models.Model):
    DOUBT_TYPE_CHOICES = [
        (1, 'Personal'),
        (2, 'Common'),
    ]

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="doubts")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="doubts")
    doubt_type = models.IntegerField(choices=DOUBT_TYPE_CHOICES)
    question = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.question} - {self.student} - {self.get_doubt_type_display()}"


class Answer(models.Model):
    doubt = models.ForeignKey(Doubt, on_delete=models.CASCADE, related_name="answers")
    student_author = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="answers", null=True, blank=True)
    staff_author = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name="answers", null=True, blank=True)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Answer to Doubt {self.doubt.id} by {'Staff' if self.staff_author else 'Student'}"
