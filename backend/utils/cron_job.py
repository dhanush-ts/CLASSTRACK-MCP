from apscheduler.schedulers.background import BackgroundScheduler
from user_manager.models import CameraMapping
from features.models import *
import requests
from decouple import config
import threading
from datetime import datetime
from django.conf import settings


class CronJob():
   
    @staticmethod
    def triggerCamera(time):
        try:
            subjects = Timetable.objects.filter(time=time).select_related('subject')
            for timetable in subjects:
                klass = timetable.subject.klass
                try:
                    camera = CameraMapping.objects.get(klass=klass)
                    # Was: json={"subject": <Subject object>, "time": <datetime>}. Neither
                    # is JSON-serialisable, so every call raised and the bare except hid it.
                    requests.post(
                        config('FLASK_URL') + "/start-attendance/",
                        json={
                            "ip": camera.ip,
                            "id": camera.id,
                            "subject": timetable.subject.id,
                            "time": datetime.now().isoformat(),
                        },
                        # lets the camera service verify the caller, and it sends the
                        # same header back when it uploads results to this API
                        headers={"X-Device-Key": settings.DEVICE_API_KEY},
                        timeout=10,
                    )
                except CameraMapping.DoesNotExist:
                    continue
                except Exception as e:
                    print(f"triggerCamera failed for {klass}: {e}")
        except Exception as e:
            print(f"triggerCamera failed: {e}")

    @staticmethod
    def update_interaction():
        yesterday = datetime.now().date() - timedelta(days=1)
        queryset = Interaction.objects.filter(date=yesterday)
        maximum_value=0
        for interaction in queryset:
            value = 0.25*interaction.reading_count + 0.25*interaction.writing_count + 0.5*interaction.hand_raising_count
            maximum_value = max(maximum_value, value)
        if maximum_value > 0:
            for interaction in queryset:
                value = 0.25*interaction.reading_count + 0.25*interaction.writing_count + 0.5*interaction.hand_raising_count
                interaction.percentile = value/maximum_value
        Interaction.objects.bulk_update(queryset, ['percentile'])


    @staticmethod
    def startScheduler():
        from django.conf import settings
        scheduler = BackgroundScheduler()
        # camera captures only make sense while face recognition is running
        unique_times = (Timetable.objects.values_list('time', flat=True).distinct()
                        if settings.VISION_ENABLED else [])
        for time in unique_times:
            def job_function(t):
                threading.Thread(target=CronJob.triggerCamera, args=[t]).start()
            scheduler.add_job(
                job_function,
                args=[time],
                id=f"trigger_camera_time_{time.hour}_{time.minute}",
                trigger='cron',
                replace_existing=True,
                hour=time.hour,
                minute=time.minute
            )
        def interaction_job():
            threading.Thread(target=CronJob.update_interaction).start()
        scheduler.add_job(
            interaction_job,
            id=f"trigger_update_interaction",
            trigger='cron',
            replace_existing=True,
            hour=2,
            minute=0
        )
        scheduler.start()


