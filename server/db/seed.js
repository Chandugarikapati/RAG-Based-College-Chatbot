import db from './database.js';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { processDocumentPipeline } from '../services/document.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const sampleDocs = [
  {
    title: 'Academic Regulations & Examination Policy 2026',
    category: 'academics',
    department: 'Academic Affairs',
    version: '2026.1',
    fileName: 'Academic_Regulations_2026.txt',
    content: `# Academic Regulations & Examination Guidelines 2026

## Section 1: Attendance Requirements
Students are required to maintain a minimum of 75% attendance in each registered course to be eligible to appear for the Semester End Examinations (SEE).
A condonation of up to 10% attendance (65% to 74%) may be granted by the Academic Dean solely on verified medical grounds supported by a valid hospital certificate. Students with attendance below 65% will be detained in that course and must re-register during the subsequent academic semester.

## Section 2: Grading System & CGPA Calculation
The institution follows a 10-point Letter Grading System:
- Grade O (Outstanding): 10 Grade Points (90% - 100% marks)
- Grade A+ (Excellent): 9 Grade Points (80% - 89% marks)
- Grade A (Very Good): 8 Grade Points (70% - 79% marks)
- Grade B+ (Good): 7 Grade Points (60% - 69% marks)
- Grade B (Above Average): 6 Grade Points (50% - 59% marks)
- Grade C (Pass): 5 Grade Points (40% - 49% marks)
- Grade F (Fail): 0 Grade Points (Below 40% marks)

Cumulative Grade Point Average (CGPA) is calculated as the sum of products of course credits and earned grade points divided by the total registered credits.

## Section 3: Re-evaluation & Supplementary Exams
Students who secure an 'F' grade may apply for Supplementary Examinations within 15 days of the declaration of main results. The fee for supplementary registration is INR 500 per subject. Students requesting re-evaluation or photocopy of answer sheets must submit an application online along with a non-refundable fee of INR 800 per answer booklet within 10 business days.
`,
  },
  {
    title: 'Official Fee Structure & Payment Policy 2026-2027',
    category: 'fees',
    department: 'Finance Office',
    version: '2026.2',
    fileName: 'Fee_Structure_2026_2027.txt',
    content: `# Official Fee Structure 2026-2027

## Section 1: Undergraduate Tuition Fees (B.Tech)
Annual tuition fees for B.Tech degree programs are structured as follows:
- B.Tech Computer Science and Engineering (CSE): INR 120,000 per academic year.
- B.Tech Electronics and Communication Engineering (ECE): INR 110,000 per academic year.
- B.Tech Mechanical Engineering (ME) & Civil Engineering (CE): INR 100,000 per academic year.

In addition to annual tuition fees, a one-time refundable Security Deposit of INR 10,000 and an annual Examination & University Registration Fee of INR 5,000 are payable at the time of admission.

## Section 2: Payment Deadlines & Late Charges
Semester fees must be paid on or before July 15 for the Odd Semester and December 15 for the Even Semester.
A late fine of INR 100 per day will be levied for payments received after the due date up to 15 days. If fees remain unpaid after 30 days, student portal access will be temporarily restricted.

## Section 3: Merit & Sports Scholarships
- 100% Tuition Fee Waiver: Awarded to candidates ranking in top 1,000 in National Entrance Examinations or securing above 98% in Class XII Board Examinations.
- 50% Tuition Fee Waiver: Awarded to candidates securing between 95% and 97.9% in Class XII Board Examinations or national sports medalists.
`,
  },
  {
    title: 'Hostel Rules & Campus Living Guidelines 2026',
    category: 'hostel',
    department: 'Student Housing & Welfare',
    version: '2026.1',
    fileName: 'Hostel_Rules_Guidelines_2026.txt',
    content: `# Student Hostel Guidelines & Residential Code 2026

## Section 1: Night Curfew & Outing Timings
To ensure campus security, all resident students must return to their respective hostel blocks before 9:30 PM on weekdays (Monday through Friday) and 10:00 PM on weekends and public holidays.
Late entries require prior approval from the Chief Warden via the online Student Living Portal. Unapproved late entry will attract a mandatory fine of INR 500 for the first offense.

## Section 2: Room Amenities & Electric Appliances
Hostel rooms are equipped with a study desk, ergonomic chair, single wardrobe, and high-speed Wi-Fi access points.
Students are strictly prohibited from using high-power electrical appliances including induction cooktops, room heaters, air conditioners, electric irons, and immersion rods. Possession of prohibited appliances will lead to confiscation and a penalty of INR 2,000.

## Section 3: Visitors & Guest Accommodations
Parents and authorized guardians may visit resident students between 4:00 PM and 7:00 PM in the designated Hostel Visitor Lounge.
Overnight stay of family guests in hostel guest rooms is subject to availability and prior written requisition at a subsidized charge of INR 800 per night per person (including breakfast). Female guests are strictly prohibited in male hostels and vice versa.
`,
  },
];

export async function seedDatabase() {
  console.log('--- Starting Database Seeding ---');

  // 1. Seed Admin User
  const adminEmail = 'admin@college.edu';
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
  if (!existingAdmin) {
    const adminPass = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?)').run(
      uuidv4(),
      adminEmail,
      adminPass,
      'College Administrator',
      'admin'
    );
    console.log('Seeded Admin Account: admin@college.edu / admin123');
  }

  // 2. Seed Student User
  const studentEmail = 'student@college.edu';
  const existingStudent = db.prepare('SELECT id FROM users WHERE email = ?').get(studentEmail);
  if (!existingStudent) {
    const studentPass = bcrypt.hashSync('student123', 10);
    db.prepare('INSERT INTO users (id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?)').run(
      uuidv4(),
      studentEmail,
      studentPass,
      'Rahul Sharma',
      'student'
    );
    console.log('Seeded Student Account: student@college.edu / student123');
  }

  // 3. Seed Sample College Documents & Process Pipeline
  for (const docSpec of sampleDocs) {
    const existingDoc = db.prepare('SELECT id FROM documents WHERE title = ?').get(docSpec.title);
    if (!existingDoc) {
      const filePath = path.join(uploadsDir, docSpec.fileName);
      fs.writeFileSync(filePath, docSpec.content, 'utf-8');

      const docId = uuidv4();
      db.prepare(`
        INSERT INTO documents (
          id, title, category, department, version, file_name, file_path, file_type, file_size, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'text/plain', ?, 'uploaded')
      `).run(
        docId,
        docSpec.title,
        docSpec.category,
        docSpec.department,
        docSpec.version,
        docSpec.fileName,
        filePath,
        Buffer.byteLength(docSpec.content)
      );

      console.log(`Processing ingestion pipeline for seeded document: "${docSpec.title}"...`);
      await processDocumentPipeline(docId);
    }
  }

  console.log('--- Database Seeding Completed Successfully ---');
}

// Run if called directly
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase().then(() => process.exit(0)).catch((err) => {
    console.error('Seeding failed:', err);
    process.exit(1);
  });
}
