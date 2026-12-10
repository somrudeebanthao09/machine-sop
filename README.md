# Machine SOP Portal — คู่มือแก้ไข Alarm & เปลี่ยนอะไหล่

เว็บแอปพลิเคชันสำหรับหน้างานโรงงาน รองรับการ **สแกน QR Code ประจำเครื่อง**, **ยืนยันตัวตนด้วยรหัสพนักงาน**, **เก็บฐานข้อมูลบน Google Sheets**, **เล่นวิดีโอจาก Google Drive**, และ **โฮสต์ฟรีบน GitHub Pages**

---

## 1. เตรียมวิดีโอบน Google Drive
1. อัปโหลดวิดีโอสอนแก้ไข Alarm / เปลี่ยนอะไหล่ ขึ้น **Google Drive**
2. คลิกขวาที่ไฟล์วิดีโอ -> **Share (แชร์)** -> ตั้งเป็น **Anyone with the link (ทุกคนที่มีลิงก์)** -> สิทธิ์ **Viewer (ผู้มีสิทธิ์อ่าน)**
3. คัดลอกลิงก์ไฟล์ (เช่น `https://drive.google.com/file/d/1ABCxyz.../view?usp=sharing`) ไปวางในคอลัมน์ `video_url` ของ Google Sheet (เว็บจะแปลงเป็นตัวเล่นวิดีโอให้อัตโนมัติ)

---

## 2. ตั้งค่าฐานข้อมูลบน Google Sheets (รหัสพนักงาน + เครื่องจักร + หัวข้อ)
1. สร้าง **Google Sheet** ใหม่
2. ไปที่เมนู **Extensions (ส่วนขยาย) > Apps Script**
3. ลบโค้ดเดิมออก แล้ววางโค้ดจากไฟล์ `apps-script/Code.gs` ลงไปทั้งหมด
4. กด **Save (บันทึก)** แล้วเลือกฟังก์ชัน `setupSampleSheets` ด้านบน -> กด **Run** 1 ครั้ง (ระบบจะสร้างแท็บ `Employees`, `Machines`, `Topics` พร้อมข้อมูลตัวอย่างให้อัตโนมัติ)
   - แท็บ **Employees**: ให้ Admin เพิ่ม/ลบรหัสพนักงานในคอลัมน์ `emp_id` (ตั้ง `active` เป็น `TRUE` เพื่อเปิดใช้งาน หรือ `FALSE` เพื่อปิดสิทธิ์)
   - แท็บ **Machines**: เพิ่มเครื่องจักรแต่ละเครื่อง
   - แท็บ **Topics**: เพิ่มหัวข้อแก้ไข Alarm (`alarm`) หรือเปลี่ยนอะไหล่ (`part`) พร้อมลิงก์วิดีโอ Google Drive
5. กด **Deploy > New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. คัดลอก **Web App URL** ที่ได้ มาวางใส่ในไฟล์ `config.js` ตรงช่อง `APPS_SCRIPT_URL`

---

## 3. นำขึ้น GitHub Pages (รันผ่าน GitHub ฟรี)
1. สร้าง Repository ใหม่บน GitHub แล้วอัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ขึ้นไป (`index.html`, `styles.css`, `app.js`, `config.js`, `data.js`, `qrcode.js`)
2. ไปที่ **Settings > Pages** ของ Repository
3. ตรง **Build and deployment > Branch** เลือก `main` และโฟลเดอร์ `/ (root)` แล้วกด **Save**
4. รอ 1–2 นาที จะได้ลิงก์เว็บ เช่น `https://yourname.github.io/machine-sop/`
5. เปิดเว็บ กดปุ่ม **QR ทั้งหมด** หรือ **QR Code** บนแต่ละเครื่อง แล้วกด **พิมพ์สติกเกอร์** ไปติดหน้าเครื่องจักรได้เลย!
   - เมื่อพนักงานสแกน QR ด้วยมือถือ -> ระบบจะถาม **รหัสพนักงาน** -> ตรวจสอบกับ Google Sheets -> เปิดหน้าเครื่องนั้นทันที
