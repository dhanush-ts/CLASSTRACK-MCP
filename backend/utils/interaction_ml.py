import os
from collections import Counter
import shutil
from features.models import Interaction
from datetime import datetime


from django.conf import settings

# YOLO (and PyTorch) load only when computer vision is enabled (VISION_ENABLED in .env).
if settings.VISION_ENABLED:
    import cv2
    from ultralytics import YOLO

    model = YOLO('utils/best.pt')
else:
    model = None

class InteractionML():

    @staticmethod
    def mark_interaction(subject, extract_dir, time):
        class_counts = Counter()
        for file in os.listdir(extract_dir): 
            if file.lower().endswith(('.png', '.jpg', '.jpeg')):
                image_path = os.path.join(extract_dir, file)
                image = cv2.imread(image_path)
                results = model(image)
                for result in results:
                    for box, cls, conf in zip(result.boxes.xyxy, result.boxes.cls, result.boxes.conf):
                        class_name = model.names[int(cls)]
                        class_counts[class_name] += 1
        shutil.rmtree(extract_dir)
        try:
            Interaction.objects.create(
                date = datetime.strptime(time, "%Y-%m-%d %H:%M:%S").date(),
                subject = subject,
                reading_count = class_counts['reading'],
                writing_count = class_counts['writing'],
                hand_raising_count = class_counts['hand-raising']
            )
        except Exception as e:
            print(e)
