# ตัวกลางสำหรับคนที่ต่อตรงไม่ได้

Worker ตัวนี้ขอรหัสชั่วคราว (อายุ 12 ชั่วโมง) จาก Cloudflare TURN ให้หน้าเกม รหัสหลักอยู่ใน Worker เท่านั้น **ห้ามใส่ลงไฟล์ใน repo**

ตอนนี้ยังไม่เปิดใช้ `ICE_URL` ใน `network.js` ยังว่าง เกมจึงต่อตรงอย่างเดียว

## เปิดใช้

1. สมัครบัญชีที่ dash.cloudflare.com
2. เปิด **Realtime › TURN Server** แล้วสร้าง TURN key เก็บ key ID กับ secret ไว้ (secret แสดงครั้งเดียว) · ก่อนกดยืนยัน ดูราคาและเงื่อนไขบัตรบนหน้านั้น
3. เปิด Terminal ในโฟลเดอร์ `turn-worker` แล้วรันทีละบรรทัด (ต้องใช้ Wrangler 4.36 ขึ้นไป)

   ```bash
   npx wrangler@4 login
   npx wrangler@4 deploy
   npx wrangler@4 secret put TURN_KEY_ID
   npx wrangler@4 secret put TURN_KEY_API_TOKEN
   ```

   สองบรรทัดท้ายจะถามค่า ให้วาง key ID และ secret ตามลำดับ
4. คัดลอกที่อยู่ที่ได้จาก `deploy` (ลงท้าย `workers.dev`) ใส่ใน `ICE_URL` ที่ `network.js` แล้ว push · ที่อยู่นี้เปิดเผยได้ ไม่ใช่รหัส

ทดสอบในเครื่อง: `node --test turn-worker/worker.test.mjs`

## ค่าใช้จ่ายและการป้องกัน

- เกินโควตาฟรีแล้วคิด $0.05 ต่อ GB ดูราคาล่าสุดที่ [หน้าราคา](https://developers.cloudflare.com/realtime/pricing/) · ใช้ตัวกลางเฉพาะตอนต่อตรงไม่ได้
- Worker รับเฉพาะคำขอจากเว็บเกม และไม่เกินราว 10 ครั้งต่อนาทีต่อ IP แต่คนที่ตั้งใจปลอมคำขอยังทำได้
- ถ้ายอดใช้ผิดปกติ ลบ TURN key ในหน้า Cloudflare เกมจะกลับไปต่อตรงอย่างเดียว
