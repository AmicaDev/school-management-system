import io
import zipfile
from unittest.mock import patch

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.people.models import Student, TeacherProfile
from apps.users.models import User

from .test_core import PW, Base


class ImportTests(Base):
    def upload(self, kind, name, content, dry="true"):
        f = SimpleUploadedFile(name, content)
        return self.client.post(f"/api/v1/{kind}/import/", {"file": f, "dry_run": dry}, format="multipart")

    def test_student_csv_validate_then_import(self):
        self.login("adm")
        csv_bytes = ("first_name,last_name,gender,date_of_birth,class,stream,index_no\n"
                     "Ann,New,F,2015-03-02,P1,A,ANN01\nBad,Row,X,,,,BAD02\nC,Three,M,,,,C003\n").encode()
        r = self.upload("students", "s.csv", csv_bytes)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual((r.data["valid"], len(r.data["invalid"])), (2, 1))
        self.assertEqual(Student.objects.count(), 2)  # dry run wrote nothing
        r = self.upload("students", "s.csv", csv_bytes, dry="false")
        self.assertEqual(r.data["created"], 2)
        self.assertTrue(Student.objects.filter(first_name="Ann", stream=self.stream).exists())
        r = self.upload("students", "s.csv", csv_bytes)
        self.assertEqual(len(r.data["duplicates"]), 2)  # Ann (now exists) + A One

    def test_teacher_xlsx_import_generates_temporary_passwords(self):
        from openpyxl import Workbook
        wb = Workbook(); ws = wb.active
        ws.append(["username", "first_name", "last_name", "gender", "password"])
        ws.append(["xt1", "Xi", "Teacher", "F", ""])
        ws.append(["t1", "Dupe", "User", "M", ""])      # username already exists
        buf = io.BytesIO(); wb.save(buf)
        self.login("adm")
        r = self.upload("teachers", "t.xlsx", buf.getvalue(), dry="false")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual((r.data["created"], len(r.data["duplicates"])), (1, 1))
        pwd = r.data["credentials"][0]["temporary_password"]
        u = User.objects.get(username="xt1")
        self.assertTrue(u.check_password(pwd))
        self.assertTrue(TeacherProfile.objects.filter(user=u).exists())

    def test_parent_import_links_children_by_index_number(self):
        self.login("adm")
        r = self.upload("parents", "p.csv", b"username,first_name,last_name,children\nnewp,N,P,S1;S2\n", dry="false")
        self.assertEqual(r.data["created"], 1, r.content)
        self.assertEqual(User.objects.get(username="newp").children.count(), 2)

    def test_student_import_with_minimal_name_gender_class(self):
        self.login("adm")
        csv_bytes = "name,gender,class\nGrace Nakato,F,Senior 1\n".encode()
        r = self.upload("students", "min_students.csv", csv_bytes, dry="false")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.data["created"], 1)
        s = Student.objects.get(first_name="Grace", last_name="Nakato")
        self.assertEqual(s.gender, "F")
        self.assertTrue(s.index_no.startswith("STU/"))
        self.assertEqual(s.stream.school_class.name, "Senior 1")
        self.assertIsNone(s.date_of_birth)

    def test_teacher_import_with_minimal_name_gender_subject(self):
        self.login("adm")
        csv_bytes = "name,gender,subject\nSamuel Mukasa,M,Chemistry\n".encode()
        r = self.upload("teachers", "min_teachers.csv", csv_bytes, dry="false")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.data["created"], 1)
        u = User.objects.get(first_name="Samuel", last_name="Mukasa")
        self.assertEqual(u.role, "TEACHER")
        self.assertTrue(u.username.startswith("samuel.mukasa"))
        p = TeacherProfile.objects.get(user=u)
        self.assertEqual(p.gender, "M")
        self.assertTrue(p.signin_code_hash)
        creds = r.data["credentials"][0]
        self.assertTrue(creds["temporary_password"])
        self.assertTrue(creds["signin_code"])
        self.assertEqual(creds["subject"], "Chemistry")

    def test_non_admin_cannot_import(self):
        self.login("t1")
        self.assertEqual(self.upload("students", "s.csv", b"first_name,last_name,gender\nA,B,M\n").status_code, 403)

    def test_weak_password_is_a_400_not_a_500(self):
        self.login("adm")
        r = self.client.post("/api/v1/teachers/", {"username": "weak", "first_name": "W", "last_name": "T", "gender": "M", "password": "12345678"}, format="json")
        self.assertEqual(r.status_code, 400)


class ReportJobTests(Base):
    def test_class_zip_job_runs_and_downloads(self):
        self.login("t1")  # class teacher of the stream
        r = self.client.post("/api/v1/reports/class-cards/", {"stream": self.stream.id, "term": self.term.id}, format="json")
        self.assertEqual(r.status_code, 202, r.content)
        self.assertEqual(r.data["status"], "DONE")
        d = self.client.get(f"/api/v1/reports/class-cards/{r.data['id']}/download/")
        self.assertEqual(d.status_code, 200)
        z = zipfile.ZipFile(io.BytesIO(b"".join(d.streaming_content)))
        self.assertEqual(len(z.namelist()), 2)
        self.login("t2")  # unrelated teacher
        self.assertEqual(self.client.post("/api/v1/reports/class-cards/", {"stream": self.stream.id, "term": self.term.id}, format="json").status_code, 403)
        self.assertEqual(self.client.get(f"/api/v1/reports/class-cards/{r.data['id']}/download/").status_code, 404)

    def test_parents_cannot_start_batch_jobs(self):
        self.login("p1")
        self.assertEqual(self.client.post("/api/v1/reports/class-cards/", {"stream": self.stream.id, "term": self.term.id}, format="json").status_code, 403)

    def test_admin_downloads_class_report_cards_zip(self):
        self.login("adm")
        r = self.client.get(f"/api/v1/reports/class-report-cards/{self.stream.school_class.id}/{self.term.id}/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r["Content-Type"], "application/zip")
        z = zipfile.ZipFile(io.BytesIO(b"".join(r.streaming_content)))
        self.assertEqual(len(z.namelist()), 2)

    def test_classes_list_includes_accurate_student_count(self):
        self.login("adm")
        r = self.client.get("/api/v1/academics/classes/")
        self.assertEqual(r.status_code, 200)
        cls_data = next((c for c in r.data if c["id"] == self.stream.school_class.id), None)
        self.assertIsNotNone(cls_data)
        self.assertEqual(cls_data["student_count"], 2)


class MaintenanceTests(Base):
    def tearDown(self):
        cache.clear()

    def test_protected_action_needs_password_and_blocks_school_api(self):
        self.login("dev")
        url = "/api/v1/developer/maintenance/"
        self.assertEqual(self.client.post(url, {"action": "toggle_maintenance"}, format="json").status_code, 400)
        self.assertEqual(self.client.post(url, {"action": "toggle_maintenance", "confirm": True, "password": "wrong"}, format="json").status_code, 403)
        self.assertEqual(self.client.post(url, {"action": "toggle_maintenance", "confirm": True, "password": PW}, format="json").status_code, 200)
        self.assertTrue(self.client.get("/api/v1/developer/status/").data["maintenance"])
        self.assertEqual(self.client.get("/api/v1/students/").status_code, 503)
        self.assertEqual(self.client.post(url, {"action": "toggle_maintenance", "confirm": True, "password": PW}, format="json").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/developer/status/").data["maintenance"], False)

    def test_retry_failed_jobs_with_none_failed(self):
        self.login("dev")
        r = self.client.post("/api/v1/developer/maintenance/", {"action": "retry_failed_jobs"}, format="json")
        self.assertEqual((r.status_code, r.data["detail"]), (200, "No failed jobs."))

    def test_error_capture_and_resolve(self):
        self.client.post("/api/v1/developer/client-errors/", {"message": "Boom password=hunter2", "source": "react"}, format="json")
        self.login("dev")
        errs = self.client.get("/api/v1/developer/errors/").data["results"]
        self.assertEqual(len(errs), 1)
        self.assertNotIn("hunter2", errs[0]["message"])
        r = self.client.post(f"/api/v1/developer/errors/{errs[0]['id']}/resolve/", {}, format="json")
        self.assertTrue(r.data["resolved"])


class BootstrapTests(Base):
    def test_production_admin_recovery_rejects_non_production_database(self):
        from django.core.management import call_command
        from django.core.management.base import CommandError
        from django.test import override_settings

        with override_settings(
            DEBUG=False,
            ENVIRONMENT="production",
            DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
        ):
            with self.assertRaisesMessage(CommandError, "not PostgreSQL"):
                call_command("recover_production_admin", username="admin", confirm_production=True)

    def test_bootstrap_creates_missing_accounts_only(self):
        import os
        from unittest import mock

        from django.core.management import call_command
        env = {"BOOTSTRAP_ADMIN_USERNAME": "boot-admin", "BOOTSTRAP_ADMIN_PASSWORD": PW, "BOOTSTRAP_ADMIN_EMAIL": "a@b.co",
               "BOOTSTRAP_DEVELOPER_USERNAME": "dev", "BOOTSTRAP_DEVELOPER_PASSWORD": PW}  # 'dev' already exists
        with mock.patch.dict(os.environ, env):
            call_command("bootstrap_users", stdout=io.StringIO())
        self.assertEqual(User.objects.get(username="boot-admin").role, "ADMIN")
        self.assertEqual(User.objects.filter(username="dev").count(), 1)
        with mock.patch.dict(os.environ, {"BOOTSTRAP_ADMIN_USERNAME": "weak", "BOOTSTRAP_ADMIN_PASSWORD": "123"}):
            call_command("bootstrap_users", stdout=io.StringIO(), stderr=io.StringIO())
        self.assertFalse(User.objects.filter(username="weak").exists())


class Phase3AdminImprovementTests(Base):
    def test_admin_account_cannot_be_permanently_deleted(self):
        self.login("adm")
        adm_user = User.objects.get(username="adm")
        r = self.client.delete(f"/api/v1/auth/users/{adm_user.id}/permanent-delete/")
        self.assertEqual(r.status_code, 400)
        self.assertIn("Administrator accounts cannot be permanently deleted", r.data.get("detail", ""))
        self.assertTrue(User.objects.filter(username="adm").exists())

    def test_teacher_and_staff_permanent_deletion(self):
        from apps.people.models import StaffMember
        self.login("adm")
        # Create a teacher user
        u = User.objects.create(username="temp_teacher", first_name="Temp", last_name="Teacher", role="TEACHER")
        u.set_password(PW)
        u.save()
        tp = TeacherProfile.objects.create(user=u, gender="M")

        # Create a staff member
        sm = StaffMember.objects.create(name="Temp Staff", gender="F", category="NON_TEACHING", position="Cook")

        # Permanently delete teacher
        r_t = self.client.delete(f"/api/v1/teachers/{tp.id}/permanent-delete/")
        self.assertEqual(r_t.status_code, 204)
        self.assertFalse(TeacherProfile.objects.filter(id=tp.id).exists())
        self.assertFalse(User.objects.filter(id=u.id).exists())

        # Permanently delete staff
        r_s = self.client.delete(f"/api/v1/staff/{sm.id}/permanent-delete/")
        self.assertEqual(r_s.status_code, 204)
        self.assertFalse(StaffMember.objects.filter(id=sm.id).exists())

    def test_attendance_fields_and_filtering(self):
        from datetime import date
        from apps.attendance.models import AttendanceRecord
        self.login("adm")
        ar = AttendanceRecord.objects.create(
            student=self.s1,
            stream=self.stream,
            subject=self.maths,
            term=self.term,
            date=date.today(),
            status="PRESENT",
            recorded_by=self.admin,
        )
        r = self.client.get(f"/api/v1/attendance/?stream__school_class={self.stream.school_class.id}&student__gender={self.s1.gender}")
        self.assertEqual(r.status_code, 200)
        items_data = r.data.get("results", r.data)
        self.assertTrue(len(items_data) >= 1)
        rec = next(item for item in items_data if item["id"] == ar.id)
        self.assertEqual(rec["class_name"], self.stream.school_class.name)
        self.assertEqual(rec["gender"], self.s1.gender)
        self.assertEqual(rec["subject_name"], self.maths.name)
        self.assertEqual(rec["term_name"], self.term.name)
        self.assertEqual(rec["academic_year"], self.term.year.name)

    def test_class_summary_detailed_includes_teacher_initials(self):
        from apps.results.models import Assessment
        self.login("adm")
        Assessment.objects.create(
            student=self.s1,
            subject=self.maths,
            exam_type=self.et,
            paper_number=1,
            term=self.term,
            score=15,
            max_score=20,
        )
        r = self.client.get(f"/api/v1/results/class-summary/?stream={self.stream.id}&term={self.term.id}&detailed=1")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(len(r.data) >= 1)
        sub_rows = r.data[0]["report"]["subjects"]
        if sub_rows:
            self.assertIn("teacher_initials", sub_rows[0])


class HeroSlideTests(Base):
    def _make_png(self, name="slide.png"):
        from PIL import Image
        buf = io.BytesIO()
        Image.new("RGB", (4, 4), color=(16, 37, 59)).save(buf, format="PNG")
        return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")

    def test_public_can_list_slides(self):
        r = self.client.get("/api/v1/academics/hero-slides/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data, [])

    def test_non_admin_cannot_add_or_delete_slide(self):
        from apps.academics.models import HeroSlide
        slide = HeroSlide.objects.create(image=self._make_png("existing.png"), title="Existing")
        try:
            self.login("t1")
            r = self.client.post(
                "/api/v1/academics/hero-slides/",
                {"image": self._make_png(), "title": "Unauthorized"},
                format="multipart",
            )
            self.assertEqual(r.status_code, 403)
            r_del = self.client.delete(f"/api/v1/academics/hero-slides/{slide.id}/")
            self.assertEqual(r_del.status_code, 403)
        finally:
            if slide.image:
                slide.image.delete(save=False)

    def test_admin_max_six_slides_enforced(self):
        from apps.academics.models import HeroSlide
        self.login("adm")
        created_ids = []
        for i in range(6):
            r = self.client.post(
                "/api/v1/academics/hero-slides/",
                {"image": self._make_png(f"s{i}.png"), "title": f"Slide {i + 1}", "order": i},
                format="multipart",
            )
            self.assertEqual(r.status_code, 201, r.content)
            created_ids.append(r.data["id"])

        self.assertEqual(HeroSlide.objects.count(), 6)

        # 7th slide must be rejected
        r7 = self.client.post(
            "/api/v1/academics/hero-slides/",
            {"image": self._make_png("s7.png"), "title": "Slide 7"},
            format="multipart",
        )
        self.assertEqual(r7.status_code, 400)
        self.assertIn("6", str(r7.data))

        # Deleting one allows adding a new slide
        r_del = self.client.delete(f"/api/v1/academics/hero-slides/{created_ids[0]}/")
        self.assertEqual(r_del.status_code, 204)
        r_new = self.client.post(
            "/api/v1/academics/hero-slides/",
            {"image": self._make_png("s_new.png"), "title": "Replacement"},
            format="multipart",
        )
        self.assertEqual(r_new.status_code, 201, r_new.content)
        self.assertEqual(HeroSlide.objects.count(), 6)

        # Clean up uploaded test files
        for slide in HeroSlide.objects.all():
            if slide.image:
                slide.image.delete(save=False)

