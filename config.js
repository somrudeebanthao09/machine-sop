/**
 * การตั้งค่าเชื่อมต่อ Google Sheets (ผ่าน Google Apps Script Web App)
 *
 * 1. เมื่อสร้าง Google Sheet และ Deploy Apps Script เสร็จแล้ว ให้นำ Web App URL มาวางที่ APPS_SCRIPT_URL
 * 2. หากยังไม่ได้ใส่ URL (ปล่อยว่างไว้) ระบบจะทำงานในโหมด Demo อัตโนมัติเพื่อให้ทดสอบใช้งานได้ทันที
 */
window.APP_CONFIG = {
  // ตัวอย่าง: 'https://script.google.com/macros/s/AKfycbx.../exec'
  APPS_SCRIPT_URL: '',

  // ชื่อโรงงาน / ระบบที่แสดงบนหน้าเว็บ
  APP_TITLE: 'Machine SOP',
  APP_SUBTITLE: 'Smart Maintenance & Alarm Guide',

  // รหัสพนักงานตัวอย่างสำหรับโหมด Demo (เมื่อยังไม่ได้ต่อ Google Sheets)
  DEMO_EMPLOYEES: [
    { id: 'EMP001', name: 'สมชาย ใจดี', role: 'Technician Line A' },
    { id: 'EMP002', name: 'วิภาดา รักงาน', role: 'Maintenance Engineer' },
    { id: 'ADMIN', name: 'ผู้ดูแลระบบ', role: 'Admin' }
  ]
};
