from django.urls import path, re_path
from contact import views

urlpatterns = [
    path("api/contact/", views.contact_submit, name="contact_submit"),
    path("api/health/", views.health_check, name="health_check"),
    path("", views.serve_dist, {"path": "index.html"}, name="home"),
    re_path(r"^(?P<path>.+)$", views.serve_dist, name="dist_files"),
]
