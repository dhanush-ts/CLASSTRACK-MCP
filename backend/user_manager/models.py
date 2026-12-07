from django.db import models
from django.contrib.auth.hashers import make_password
from django.db.models.signals import pre_save
from django.dispatch import receiver


class Klass(models.Model):
    year = models.PositiveSmallIntegerField(choices=[(x, x) for x in [1, 2, 3, 4]])
    department = models.CharField(max_length=10, choices=[(x, x) for x in ["CSE", "AIML", "AIDS", "IT", "ECE", "EEE", "MECH", "CIVIL"]])
    section = models.CharField(max_length=1)

    class Meta:
        unique_together = ('year', 'department', 'section')

    def __str__(self) -> str:
        return f"{self.year} - {self.department} - {self.section}"


class CameraMapping(models.Model):
    name = models.CharField(max_length=255)
    ip = models.GenericIPAddressField(unique=True)
    klass = models.ForeignKey(Klass, on_delete=models.CASCADE)

    class Meta:
        unique_together = ('ip', 'klass')
    
    def __str__(self):
        return f"{self.klass} - {self.ip}"

class Student(models.Model):
    rollno = models.PositiveIntegerField(unique=True)
    name = models.CharField(max_length=255)
    password = models.CharField(max_length=255, default='Changeme@123')
    klass = models.ForeignKey(Klass, on_delete=models.SET_NULL, null=True, blank=True)
    category = models.PositiveSmallIntegerField(choices=[
            (0, "Common"), 
            (1, "Weak Learner"), 
            (2, "Average"), 
            (3, "Good"), 
            (4, "Topper")
        ], default=0)
    profile_photo = models.ImageField(upload_to='profile-photo/', null=True, blank=True)
    fcm_token = models.TextField(blank=True, null=True)
    
    def save(self, *args, **kwargs):
        if not self.password.startswith('pbkdf2_sha256$'):
            self.password = make_password(self.password)        
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.rollno} - {self.name}"


class Staff(models.Model):
    id = models.CharField(max_length=20, primary_key=True)
    name = models.CharField(max_length=255)
    password = models.CharField(max_length=255, default='Changeme@123')
    fcm_token = models.TextField(blank=True, null=True)

    def save(self, *args, **kwargs):
        if not self.password.startswith('pbkdf2_sha256$'):
            self.password = make_password(self.password)        
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.id} - {self.name}"
    

class Admin(models.Model):
    id = models.CharField(max_length=20, primary_key=True)
    name = models.CharField(max_length=255)
    password = models.CharField(max_length=255, default='Changeme@123')
    fcm_token = models.TextField(blank=True, null=True)

    def save(self, *args, **kwargs):
        if not self.password.startswith('pbkdf2_sha256$'):
            self.password = make_password(self.password)        
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.id} - {self.name}"
    

class Subject(models.Model):
    code = models.CharField(max_length=20)
    title = models.CharField(max_length=255)
    staff = models.ForeignKey(Staff, on_delete=models.CASCADE)
    klass = models.ForeignKey(Klass, on_delete=models.CASCADE)

    class Meta:
        unique_together = ('code', 'klass')

    def __str__(self) -> str:
        return f"{self.title} - {self.klass}"

