# IT Inventory Management (Supabase + HTML/CSS/JavaScript)

## ความสามารถ
- สมัครสมาชิกและเข้าสู่ระบบด้วย Supabase Auth
- Dashboard: จำนวนรายการ, จำนวนคงเหลือ, สินค้าใกล้หมด, มูลค่าคงคลัง
- เพิ่ม / แก้ไข / ลบสินค้า
- ค้นหาสินค้าและกรองตามหมวดหมู่/สถานะสต็อก
- รับสินค้าเข้าและเบิกสินค้าออก
- บันทึกประวัติการเคลื่อนไหว 50 รายการล่าสุด
- PostgreSQL + Row Level Security (RLS)

## วิธีติดตั้ง
1. สร้างโปรเจกต์ใน https://supabase.com
2. เปิด SQL Editor แล้วรันไฟล์ `schema.sql`
3. ไปที่ Project Settings > API Keys แล้วคัดลอก Project URL และ Publishable Key
4. เปิด `app.js` แล้วแทนค่า:
   - `ใส่_PROJECT_URL_ของคุณ`
   - `ใส่_PUBLISHABLE_KEY_ของคุณ`
5. เปิดโฟลเดอร์นี้ด้วย VS Code
6. ใช้ส่วนขยาย Live Server แล้วกด Open with Live Server ที่ `index.html`
7. สมัครสมาชิกผ่านหน้าเว็บ แล้วเข้าสู่ระบบ

## หมายเหตุด้านความปลอดภัย
- ใช้ Publishable Key ในหน้าเว็บได้เมื่อเปิด RLS และกำหนด Policies อย่างถูกต้อง
- ห้ามใส่ Secret Key หรือ service_role key ใน HTML/JavaScript ฝั่ง browser
- SQL Policies ชุดตัวอย่างนี้ให้ผู้ใช้ที่ authenticated ทุกคนอ่านและจัดการข้อมูลร่วมกัน เหมาะกับโปรเจกต์ฝึกหรือระบบภายในขนาดเล็กเท่านั้น
- ระบบจริงควรเพิ่ม role เช่น admin/staff, จำกัดข้อมูลตามองค์กร และจำกัดสิทธิ์แก้ไข quantity ให้ทำผ่านกระบวนการ stock movement เท่านั้น
- การลบสินค้าที่มีประวัติ stock movement จะถูกป้องกันด้วย foreign key เพื่อรักษาประวัติ
- ตัวอย่างนี้ใช้การยืนยันอีเมลตามค่าเริ่มต้นของ Supabase หากเปิด Email confirmation ต้องกดยืนยันจากอีเมลก่อนเข้าสู่ระบบ
