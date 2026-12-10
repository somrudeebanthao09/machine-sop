/**
 * ข้อมูลเครื่องจักร หัวข้อแก้ไข Alarm และการเปลี่ยนอะไหล่
 * คุณสามารถเพิ่ม/แก้ไขเครื่องจักร หัวข้อ วิดีโอ (.mp4 หรือ YouTube) และขั้นตอนได้จากไฟล์นี้เลย
 */
window.MACHINE_SOP_DATA = [
  {
    id: 'mc-01',
    code: 'CNC-01',
    name: 'เครื่อง CNC Milling Mazak VCN-530C',
    location: 'Line A — โซนกลึงและกัดชิ้นงาน',
    description: 'ศูนย์กัดแนวตั้งความเร็วสูง สำหรับงานขึ้นรูปชิ้นส่วนโลหะ',
    imageUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#eef2ff"/><stop offset="100%" stop-color="#c7d2fe"/></linearGradient></defs><rect width="640" height="360" fill="url(#g1)"/><rect x="180" y="65" width="280" height="230" rx="18" fill="#ffffff" stroke="#4f46e5" stroke-width="4"/><rect x="210" y="95" width="150" height="110" rx="10" fill="#e0e7ff" stroke="#6366f1" stroke-width="3"/><rect x="275" y="105" width="20" height="55" rx="4" fill="#4f46e5"/><path d="M240 190h90" stroke="#4f46e5" stroke-width="6" stroke-linecap="round"/><rect x="380" y="95" width="55" height="90" rx="8" fill="#1e1b4b"/><circle cx="407" cy="120" r="10" fill="#38bdf8"/><rect x="392" y="142" width="30" height="8" rx="3" fill="#818cf8"/><rect x="392" y="158" width="30" height="8" rx="3" fill="#818cf8"/><text x="320" y="330" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#3730a3">CNC MILLING CENTER</text></svg>'
      ),
    topics: [
      {
        id: 'cnc01-alarm-e104',
        category: 'alarm',
        alarmCode: 'AL-104',
        title: 'แก้ไข Alarm AL-104: Spindle Overload / ความร้อนสูงเกิน',
        summary: 'ตรวจสอบระบบหล่อเย็น Spindle และรีเซ็ตอินเวอร์เตอร์อย่างปลอดภัย',
        duration: '02:45',
        estimatedTime: '5-10 นาที',
        // ใส่ลิงก์ไฟล์ .mp4 (เช่น "videos/cnc01-al104.mp4") หรือ YouTube URL (เช่น "https://www.youtube.com/watch?v=...")
        // หากปล่อยว่างไว้ ระบบจะแสดงวิดีโอสาธิตขั้นตอนแบบ Interactive อัตโนมัติ
        videoUrl: '',
        tools: [
          'ประแจหกเหลี่ยม เบอร์ 5',
          'เทอร์โมมิเตอร์อินฟราเรด (ถ้ามี)',
          'ผ้าสะอาดและปืนลมเป่าฝุ่น'
        ],
        safety: [
          'กดปุ่ม Emergency Stop และรอให้ Spindle หยุดสนิทก่อนเปิดฝาครอบ',
          'ห้ามสัมผัสตัว Spindle ทันทีหากยังมีความร้อนสูง'
        ],
        steps: [
          {
            title: 'หยุดการทำงานและตรวจหน้าจอ Alarm',
            detail: 'กดปุ่ม Feed Hold แล้วตามด้วย Reset จากนั้นบันทึกค่า Load % ล่าสุดที่หน้าจอ CNC'
          },
          {
            title: 'ตรวจสอบพัดลมระบายความร้อนและฟิลเตอร์',
            detail: 'เปิดฝาครอบด้านบนหัว Spindle ใช้ปืนลมเป่าทำความสะอาดคราบฝุ่นและเศษโลหะที่อุดตัน'
          },
          {
            title: 'เช็คระดับน้ำมันหล่อเย็น Spindle Chiller',
            detail: 'ดูเกจระดับน้ำมันด้านหลังเครื่อง หากต่ำกว่าขีด MIN ให้เติมน้ำมัน Chiller ชนิด ISO VG 2'
          },
          {
            title: 'รีเซ็ต Alarm และทดสอบเดินเครื่องเปล่า',
            detail: 'กดปุ่ม Reset ที่หน้าจอควบคุม ทดสอบหมุน Spindle ที่ 1,500 RPM เป็นเวลา 2 นาทีเพื่อดูค่า Load'
          }
        ]
      },
      {
        id: 'cnc01-part-sensor',
        category: 'part',
        alarmCode: null,
        title: 'เปลี่ยน Proximity Sensor แกน X (Home Position)',
        summary: 'วิธีถอดเปลี่ยนเซนเซอร์จับตำแหน่ง Home และตั้งระยะ Gap ใหม่',
        duration: '04:10',
        estimatedTime: '15-20 นาที',
        videoUrl: '',
        tools: [
          'Proximity Sensor รุ่น E2E-X2D1-N (สำรอง)',
          'ประแจปากตาย เบอร์ 17',
          'Feeler Gauge 0.8 mm'
        ],
        safety: [
          'ปิด Main Breaker และติดป้าย Lockout/Tagout ก่อนถอดสายไฟเซนเซอร์',
          'ระวังคมเศษโลหะบริเวณรางสไลด์แกน X'
        ],
        steps: [
          {
            title: 'ปิดไฟหลักและถอดฝาครอบรางแกน X',
            detail: 'หมุน Main Switch ไปที่ OFF แล้วคลายสกรูฝาครอบ Way Cover ด้านซ้าย'
          },
          {
            title: 'ถอดสายและคลายน็อตยึดเซนเซอร์ตัวเก่า',
            detail: 'ปลดคอนเนคเตอร์ M12 ออก แล้วใช้ประแจเบอร์ 17 คลายน็อตล็อกเซนเซอร์'
          },
          {
            title: 'ติดตั้งเซนเซอร์ใหม่และตั้งระยะ Gap',
            detail: 'ใส่เซนเซอร์ใหม่เข้าไปโดยใช้ Feeler Gauge 0.8 mm วัดระยะห่างจาก Dog Trigger แล้วขันน็อตให้แน่น'
          },
          {
            title: 'ทดสอบสัญญาณไฟ LED และทำ Zero Return',
            detail: 'เปิดไฟเครื่อง เลื่อนแกน X ช้าๆ ดูไฟ LED สีส้มติดสว่างตรงตำแหน่ง จากนั้นสั่ง Zero Return'
          }
        ]
      }
    ]
  },
  {
    id: 'mc-02',
    code: 'PK-02',
    name: 'เครื่องบรรจุอัตโนมัติ Auto Packer P-400',
    location: 'Line B — โซนแพ็คกิ้ง',
    description: 'เครื่องซีลและบรรจุซองอัตโนมัติความเร็วสูง พร้อมชุดตัดฟิล์ม',
    imageUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ecfdf5"/><stop offset="100%" stop-color="#99f6e4"/></linearGradient></defs><rect width="640" height="360" fill="url(#g2)"/><rect x="130" y="210" width="380" height="34" rx="17" fill="#0f766e"/><circle cx="165" cy="227" r="10" fill="#ffffff"/><circle cx="320" cy="227" r="10" fill="#ffffff"/><circle cx="475" cy="227" r="10" fill="#ffffff"/><rect x="180" y="135" width="75" height="65" rx="8" fill="#ffffff" stroke="#0d9488" stroke-width="4"/><rect x="285" y="135" width="75" height="65" rx="8" fill="#ffffff" stroke="#0d9488" stroke-width="4"/><rect x="390" y="135" width="75" height="65" rx="8" fill="#ccfbf1" stroke="#0d9488" stroke-width="4"/><rect x="280" y="65" width="85" height="45" rx="8" fill="#0d9488"/><path d="M322 110v25" stroke="#0d9488" stroke-width="6"/><text x="320" y="310" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#115e59">AUTO PACKING LINE</text></svg>'
      ),
    topics: [
      {
        id: 'pk02-alarm-e08',
        category: 'alarm',
        alarmCode: 'E-08',
        title: 'แก้ไข Alarm E-08: Film Jam / ฟิล์มติดบริเวณชุดดึง',
        summary: 'ขั้นตอนเคลียร์ฟิล์มที่ติดและปรับตั้งลูกกลิ้งดึงฟิล์มให้ตรงแนว',
        duration: '01:55',
        estimatedTime: '5 นาที',
        videoUrl: '',
        tools: [
          'คัตเตอร์เซฟตี้',
          'แอลกอฮอล์เช็ดทำความสะอาดลูกกลิ้ง',
          'ผ้าไม่มีขุย'
        ],
        safety: [
          'ห้ามเอามือเข้าใกล้ชุด Jaw ซีลความร้อน (อุณหภูมิ ~160°C)',
          'เปิดประตูนิรภัยให้ Interlock ตัดการทำงานก่อนทุกครั้ง'
        ],
        steps: [
          {
            title: 'เปิดประตูนิรภัยและปลดคลัตช์ลูกกลิ้ง',
            detail: 'ดึงคันโยกปลดแรงกดของลูกกลิ้งดึงฟิล์มออก เพื่อให้ดึงฟิล์มที่ยับออกได้ง่าย'
          },
          {
            title: 'ตัดฟิล์มส่วนที่ยับและทำความสะอาดลูกกลิ้ง',
            detail: 'ใช้คัตเตอร์ตัดฟิล์มที่ติดออก แล้วใช้ผ้าชุบแอลกอฮอล์เช็ดคราบกาวบนลูกกลิ้งยาง'
          },
          {
            title: 'ร้อยฟิล์มใหม่ตามแนวลูกศรและกด Reset',
            detail: 'จัดแนวฟิล์มให้ตรงกับเซ็นเซอร์อ่านมาร์คสีดำ ปิดประตูนิรภัย แล้วกดปุ่ม Alarm Reset'
          }
        ]
      },
      {
        id: 'pk02-part-heater',
        category: 'part',
        alarmCode: null,
        title: 'เปลี่ยนแท่งฮีตเตอร์ (Heater Cartridge) ชุดซีลแนวตั้ง',
        summary: 'การถอดเปลี่ยนฮีตเตอร์ที่ขาดและเช็คค่าความต้านทานก่อนเดินเครื่อง',
        duration: '05:20',
        estimatedTime: '25 นาที',
        videoUrl: '',
        tools: [
          'Heater Cartridge 220V 300W',
          'มัลติมิเตอร์',
          'จาระบีทนความร้อน (Thermal Paste)',
          'ประแจหกเหลี่ยม เบอร์ 3'
        ],
        safety: [
          'รอให้อุณหภูมิชุดซีลลดลงต่ำกว่า 45°C ก่อนเริ่มงาน',
          'ตัดเบรกเกอร์ย่อยของชุดฮีตเตอร์ก่อนถอดสายไฟ'
        ],
        steps: [
          {
            title: 'วัดค่าความต้านทานฮีตเตอร์เดิม',
            detail: 'ใช้มัลติมิเตอร์วัดค่าโอห์มที่ขั้วฮีตเตอร์ หากค่าเป็น OL (ขาด) ให้ดำเนินการเปลี่ยน'
          },
          {
            title: 'คลายสกรูยึดและดึงฮีตเตอร์เดิมออก',
            detail: 'คลาย Set Screw ด้านข้างบล็อกซีลด้วยหกเหลี่ยมเบอร์ 3 แล้วค่อยๆ ดันแท่งฮีตเตอร์ออก'
          },
          {
            title: 'ทา Thermal Paste และใส่ฮีตเตอร์ใหม่',
            detail: 'ทาจาระบีนำความร้อนบางๆ ที่ผิวฮีตเตอร์ใหม่ สอดเข้าบล็อกให้สุดแล้วขัน Set Screw ล็อก'
          },
          {
            title: 'ต่อสายไฟและทดสอบอุ่นเครื่อง',
            detail: 'ต่อขั้วสายไฟหุ้มฉนวนทนความร้อน เปิดเครื่องตั้งอุณหภูมิ 150°C และสังเกตค่า PID นิ่งปกติ'
          }
        ]
      }
    ]
  },
  {
    id: 'mc-03',
    code: 'RB-03',
    name: 'หุ่นยนต์แขนกล Palletizer Fanuc M-410',
    location: 'Line C — โซนจัดเรียงพาเลท',
    description: 'แขนกล 4 แกนสำหรับยกกล่องและจัดเรียงขึ้นพาเลทอัตโนมัติ',
    imageUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffbeb"/><stop offset="100%" stop-color="#fde68a"/></linearGradient></defs><rect width="640" height="360" fill="url(#g3)"/><rect x="220" y="255" width="120" height="30" rx="8" fill="#b45309"/><path d="M280 255L245 165L350 110L415 165" fill="none" stroke="#d97706" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><circle cx="280" cy="255" r="14" fill="#ffffff" stroke="#b45309" stroke-width="4"/><circle cx="245" cy="165" r="14" fill="#ffffff" stroke="#b45309" stroke-width="4"/><circle cx="350" cy="110" r="14" fill="#ffffff" stroke="#b45309" stroke-width="4"/><rect x="385" y="175" width="60" height="50" rx="6" fill="#ffffff" stroke="#d97706" stroke-width="4"/><text x="320" y="330" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#92400e">ROBOTIC PALLETIZER</text></svg>'
      ),
    topics: [
      {
        id: 'rb03-alarm-srvo062',
        category: 'alarm',
        alarmCode: 'SRVO-062',
        title: 'แก้ไข Alarm SRVO-062: BZAL (แบตเตอรี่ Encoder อ่อน)',
        summary: 'เปลี่ยนแบตเตอรี่ที่ฐานหุ่นยนต์และทำ Master/Calibrate ใหม่',
        duration: '03:40',
        estimatedTime: '15 นาที',
        videoUrl: '',
        tools: [
          'แบตเตอรี่ Alkaline D-Cell 4 ก้อน (เปลี่ยนขณะเปิดเครื่อง!)',
          'ไขควงแฉก'
        ],
        safety: [
          'สำคัญ: ต้องเปิดไฟตู้คอนโทรลไว้ขณะเปลี่ยนแบตเตอรี่ มิฉะนั้นค่า Zero Position จะหาย',
          'ห้ามเข้าในเขตกรงนิรภัยขณะหุ่นยนต์อยู่ในโหมด Auto'
        ],
        steps: [
          {
            title: 'เปิดไฟตู้คอนโทรลค้างไว้ในโหมด Teach (T1)',
            detail: 'บิดกุญแจหน้าตู้ไปที่โหมด T1 และกด Emergency Stop ที่ Teach Pendant'
          },
          {
            title: 'เปิดฝาช่องใส่แบตเตอรี่ที่ฐานหุ่นยนต์',
            detail: 'ใช้ไขควงแฉกเปิดฝาด้านหลังฐานหุ่นยนต์ เปลี่ยนถ่าน D-Cell ใหม่ทีละก้อนให้ถูกขั้ว'
          },
          {
            title: 'รีเซ็ตค่า Pulse Coder และ Restart',
            detail: 'บนหน้าจอ Teach Pendant เข้า Menu > System > Master/Cal กด RES_PCA แล้วปิด-เปิดตู้คอนโทรลใหม่'
          }
        ]
      },
      {
        id: 'rb03-part-vacuum',
        category: 'part',
        alarmCode: null,
        title: 'เปลี่ยนลูกยางดูดสุญญากาศ (Vacuum Suction Cup)',
        summary: 'เปลี่ยนลูกยางที่ฉีกขาดหรือแข็งตัวเพื่อป้องกันกล่องหลุดระหว่างยก',
        duration: '02:10',
        estimatedTime: '10 นาที',
        videoUrl: '',
        tools: [
          'Suction Cup ขนาด Ø50 mm',
          'ประแจปากตาย เบอร์ 14'
        ],
        safety: [
          'ปิดวาล์วลมหลักของหัวจับ (Gripper) ก่อนถอดเปลี่ยนลูกยาง'
        ],
        steps: [
          {
            title: 'นำแขนกลมาที่ตำแหน่ง Maintenance และปิดลม',
            detail: 'ขยับแขนกลมาที่จุดปลอดภัย ปิดวาล์วลมจ่ายเข้า Gripper'
          },
          {
            title: 'หมุนถอดลูกยางตัวเดิมและใส่ตัวใหม่',
            detail: 'ใช้ประแจเบอร์ 14 จับข้อต่อไว้ แล้วหมุนลูกยางตัวใหม่เข้าไปให้แน่นพอดี'
          },
          {
            title: 'เปิดลมและทดสอบแรงดูด',
            detail: 'สั่งดูดกล่องตัวอย่างด้วยมือในโหมด T1 ตรวจสอบว่าไม่มีเสียงลมรั่วและค่า Vacuum ถึง -65 kPa'
          }
        ]
      }
    ]
  }
];
