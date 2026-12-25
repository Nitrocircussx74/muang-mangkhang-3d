# หมู่บ้านคริสต์มาส 3D

เกมกระดานออนไลน์ 2-6 คน · Three.js + PeerJS (P2P) ไม่มี backend ของตัวเอง

## ลองในเครื่อง

```bash
python3 -m http.server 8080   # เปิด http://localhost:8080 (เปิดไฟล์ตรงๆ ไม่ได้ เพราะใช้ ES module)
node test.js                  # ทดสอบกติกา
```

## ขึ้นเว็บฟรี

- **GitHub Pages:** push ไฟล์ทั้งหมดขึ้น repo → Settings › Pages › Deploy from a branch › `main` / `(root)`
- **Vercel:** รัน `npx vercel --prod` ในโฟลเดอร์นี้ (Framework: Other)

## ข้อจำกัด

- ต้องพึ่งเซิร์ฟเวอร์จับคู่สาธารณะของ PeerJS และ CDN unpkg
- ไม่มี TURN server บางเครือข่ายอาจต่อกันไม่ติด
- Host ปิดแท็บ เกมหยุดจนกว่าจะเปิดลิงก์เดิมแล้วกด "กลับมาเป็น Host"
- ลูกเต๋าเป็นแอนิเมชันที่จบตรงแต้มจาก Host ไม่ใช่ physics จริง
- ยังไม่มีการแลกเปลี่ยนที่ดิน
