import PyPDF2
from firebase_admin import messaging

class FeatureHelper():

    @staticmethod
    def extract_text_from_pdf(pdf_path):
        try:
            with open(pdf_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                extracted_text = ''
                for page_num in range(len(pdf_reader.pages)):
                    page = pdf_reader.pages[page_num]
                    extracted_text += page.extract_text()
                return extracted_text
        except Exception as e:
            print(e)
            return ""
        
    @staticmethod
    def send_push_notification(fcm_token, title, body):
        message = messaging.Message(
                    notification=messaging.Notification(
                        title= title,
                        body= body
                    ),
                    token=fcm_token,
                    data=None,
                    android=messaging.AndroidConfig(
                        priority='high',
                        notification=messaging.AndroidNotification(
                            visibility='public',
                            default_vibrate_timings=True,  
                            default_sound=True,
                        )
                    ),
                )
        try:
            messaging.send(message)
        except Exception as e:
            print(e)

    @staticmethod
    def send_multicast_push_notification(fcm_tokens, title, body):
        if len(fcm_tokens)!=0:
            message = messaging.MulticastMessage(
                        notification=messaging.Notification(
                            title= title,
                            body= body
                        ),
                        tokens=fcm_tokens,
                        data=None,
                        android=messaging.AndroidConfig(
                            priority='high',
                            notification=messaging.AndroidNotification(
                                visibility='public',
                                default_vibrate_timings=True,  
                                default_sound=True,
                            )
                        ),
                    )
            try:
                messaging.send_each_for_multicast(message)
            except Exception as e:
                print(e)
