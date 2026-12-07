import os
import numpy as np
from datetime import datetime
from django.db import transaction
from features.models import *
from user_manager.models import *
from student_manager.models import *
import shutil
from django.conf import settings

# The models load only when computer vision is enabled (VISION_ENABLED in .env).
if settings.VISION_ENABLED:
    import cv2
    from insightface.app import FaceAnalysis

    app = FaceAnalysis(name="buffalo_l")
    app.prepare(ctx_id=0, det_size=(640, 640))
else:
    app = None

KNOWN_ENCODINGS_PATH = 'utils/known_encondings.npy'
STUDENT_IDS_PATH = 'utils/student_ids.npy'

try:
    known_encodings = list(np.load(KNOWN_ENCODINGS_PATH, allow_pickle=True))
    student_ids = list(np.load(STUDENT_IDS_PATH, allow_pickle=True))
except FileNotFoundError:
    known_encodings = []
    student_ids = []


@receiver(post_save, sender=Student)
def add_to_known_encodings(sender, instance, created, **kwargs):
    if settings.VISION_ENABLED and app is not None and instance.profile_photo:
        AttendanceML.process_profile_photo(instance)



class AttendanceML():

    @staticmethod
    def encode_all():
        global known_encodings, student_ids
        students = Student.objects.all()
        for student in students:
            if student.profile_photo:
                img_path = student.profile_photo.path
                img = cv2.imread(img_path)
                faces = app.get(img)
                if faces:
                    known_encodings.append(faces[0].embedding)
                    student_ids.append(student.rollno)
        np.save(KNOWN_ENCODINGS_PATH, known_encodings)
        np.save(STUDENT_IDS_PATH, student_ids)
        print("Encodings and IDs saved successfully.")

    @staticmethod
    def calculate_distance(embedding1, embedding2):
        return np.linalg.norm(embedding1 - embedding2)

    @staticmethod
    def process_profile_photo(instance):
        global known_encodings, student_ids
        if instance.profile_photo and instance.profile_photo.path:
            img_path = instance.profile_photo.path
            img = cv2.imread(img_path)
            faces = app.get(img)
            if faces:
                if instance.rollno not in student_ids:
                    known_encodings.append(faces[0].embedding)
                    student_ids.append(instance.rollno)
                    np.save(KNOWN_ENCODINGS_PATH, known_encodings)
                    np.save(STUDENT_IDS_PATH, student_ids)
                    print(f"Encoding added for student ID: {instance.rollno}")
    
    @staticmethod
    def process_image(image_path):
        global student_ids
        matched_ids = set()
        frame = cv2.imread(image_path)
        if frame is None:
            print(f"Error: Unable to read the image at {image_path}.")
            return matched_ids

        faces = app.get(frame)
        for face in faces:
            embedding = face.embedding
            min_distance = float("inf")
            matched_id = "Unknown"
            for i, known_embedding in enumerate(known_encodings):
                distance = AttendanceML.calculate_distance(embedding, known_embedding)
                if distance < min_distance:
                    min_distance = distance
                    matched_id = student_ids[i]
            if matched_id != 'Unknown':
                matched_ids.add(matched_id)
        return matched_ids
    

    @staticmethod
    def mark_attendance(rollnos, subject, date):
        all_students = Student.objects.filter(klass=subject.klass)
        present_students = all_students.filter(rollno__in=rollnos)
        od_rollnos = list(Attendance.objects.filter(date=date, subject=subject, status=2).values_list('student__rollno', flat=True))
        absent_students = all_students.exclude(rollno__in=(rollnos | set(od_rollnos)))
        attendance_records = []
        for student in present_students:
            attendance = Attendance(student=student, date=date, subject=subject, status=1)
            attendance_records.append(attendance)
        for student in absent_students:
            attendance = Attendance(student=student, date=date, subject=subject, status=0)
            attendance_records.append(attendance)
        if attendance_records:
            with transaction.atomic():
                Attendance.objects.bulk_create(attendance_records)
    

    #  EXPOSED TO API VIEWS

    @staticmethod
    def get_rollno_from_photos(subject, extract_dir, start_time):
        matched_rollnos = set()

        for root, _, files in os.walk(extract_dir):
            for file in files:
                if file.lower().endswith(('.png', '.jpg', '.jpeg')):
                    image_path = os.path.join(root, file)
                    matched_ids = AttendanceML.process_image(image_path)
                    matched_rollnos.update(matched_ids)
        shutil.rmtree(extract_dir)
        date = datetime.strptime(start_time, "%Y-%m-%d %H:%M:%S")
        matched_rollnos = {int(x) for x in matched_rollnos}
        AttendanceML.mark_attendance(matched_rollnos, subject, date.date())


    @staticmethod
    def get_rollno_from_video(slot, video_path, date):
        matched_rollnos = set()

        cap = cv2.VideoCapture(video_path)
        fps = cap.get(cv2.CAP_PROP_FPS)
        frame_interval = int(fps)
        frame_count = 0
        if not cap.isOpened():
            print("Error: Unable to open video file.")
            return matched_rollnos
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            frame_count += 1
            if frame_count % frame_interval != 0:
                continue

            faces = app.get(frame)

            for face in faces:
                embedding = face.embedding
                min_distance = float("inf")
                matched_id = "Unknown"
                for i, known_embedding in enumerate(known_encodings):
                    distance = AttendanceML.calculate_distance(embedding, known_embedding)
                    if distance < min_distance:
                        min_distance = distance
                        matched_id = student_ids[i]
                if matched_id != 'Unknown':
                    matched_rollnos.add(matched_id)
        cap.release()
        os.remove(video_path)
        matched_rollnos = {int(x) for x in matched_rollnos}
        AttendanceML.mark_attendance(matched_rollnos, slot.subject, date)

# AttendanceML.encode_all()

