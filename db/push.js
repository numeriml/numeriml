import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const crypto = globalThis.crypto || webcrypto;

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function hashPassword(password) {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  const hashHex = Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return { hashHex, saltHex };
}

async function main() {
  loadEnvLocal();
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error('Missing DATABASE_URL in environment or .env.local');
    process.exit(1);
  }

  const sql = neon(dbUrl);
  const schemaPath = path.resolve(process.cwd(), 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const cleanedSql = schemaSql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  const statements = cleanedSql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const stmt of statements) {
    await sql(stmt);
  }
  console.log('Schema applied successfully.');

  // Seed Course
  await sql`
    INSERT INTO courses (id, title, subtitle, description, duration_label, level_label, is_visible, sort_order)
    VALUES (
      'math-modeling-01',
      'Mathematical Modeling in the Real World',
      'From Physical Reality & Linear Algebra to Numerical Simulation & ML',
      'Interactive 3-hour computational mathematics workshop connecting calculus, linear algebra, finite differences, and browser-based engineering labs.',
      '3 Hours',
      'Beginner',
      TRUE,
      1
    )
    ON CONFLICT (id) DO NOTHING
  `;

  // Seed Modules
  const modules = [
    ['section1', 'math-modeling-01', 'section', 'Section 01', 'Mathematical Modelling', './sections/section1.html', null, null, 1, true, false],
    ['section2', 'math-modeling-01', 'section', 'Section 02', 'Linear Algebra', './sections/section2.html', null, null, 2, true, false],
    ['section3', 'math-modeling-01', 'section', 'Section 03', 'Differential Equations & Calculus in ML', './sections/section3.html', null, null, 3, true, false],
    ['section4', 'math-modeling-01', 'section', 'Section 04', 'Linear Algebra Meets Simulation & ML', './sections/section4.html', null, null, 4, true, false],
    ['lab-suspension', 'math-modeling-01', 'lab', 'Lab 01', 'Quarter-Car Suspension Benchmark', './labs/suspension-lab/section.html', './labs/suspension-lab/lab.css', './labs/suspension-lab/standalone.html', 5, true, false],
    ['vision-lab', 'math-modeling-01', 'lab', 'Lab 02', 'Dashcam Vision Recovery & Edge Compression', './labs/vision-lab/section.html', './labs/vision-lab/lab.css', './labs/vision-lab/standalone.html', 6, true, false]
  ];

  for (const m of modules) {
    await sql`
      INSERT INTO course_modules (id, course_id, module_type, code_label, title, fragment_path, css_path, standalone_path, sort_order, is_visible, requires_review)
      VALUES (${m[0]}, ${m[1]}, ${m[2]}, ${m[3]}, ${m[4]}, ${m[5]}, ${m[6]}, ${m[7]}, ${m[8]}, ${m[9]}, ${m[10]})
      ON CONFLICT (id) DO NOTHING
    `;
  }

  // Seed Cohort Group NUMERI2026
  const groupRows = await sql`
    INSERT INTO cohort_groups (name, registration_code, description, is_active)
    VALUES ('2026 Workshop Batch A', 'NUMERI2026', 'Default 2026 Workshop Cohort', TRUE)
    ON CONFLICT (registration_code) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
  `;
  const groupId = groupRows[0].id;

  await sql`
    INSERT INTO group_course_access (group_id, course_id, allowed_module_ids)
    VALUES (${groupId}, 'math-modeling-01', NULL)
    ON CONFLICT (group_id, course_id) DO NOTHING
  `;

  // Seed Admin User (requires ADMIN_PASSWORD in .env.local — never hardcode!)
const adminUser = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
const adminPass = process.env.ADMIN_PASSWORD;
if (!adminPass) {
  throw new Error('Missing ADMIN_PASSWORD in .env.local');
}
const { hashHex, saltHex } = await hashPassword(adminPass);

const adminRows = await sql`
  INSERT INTO users (
    full_name, college_email, personal_email, contact_phone,
    program, discipline, enrollment_year, graduation_year,
    username, username_display, password_hash, password_salt, role
  )
  VALUES (
    'Workshop Administrator', 'admin@numeriml.org', 'admin@numeriml.org', NULL,
    'Others', 'Others', 2024, 2026,
    ${adminUser}, ${adminUser}, ${hashHex}, ${saltHex}, 'admin'
  )
  ON CONFLICT (username) DO UPDATE SET
    password_hash = EXCLUDED.password_hash,
    password_salt = EXCLUDED.password_salt,
    role = 'admin'
  RETURNING id
`;

  if (adminRows.length > 0) {
    await sql`
      INSERT INTO group_memberships (user_id, group_id)
      VALUES (${adminRows[0].id}, ${groupId})
      ON CONFLICT DO NOTHING
    `;
  }

  console.log('Seed data verified.');
}

main().catch((err) => {
  console.error('db:push failed:', err.message);
  process.exit(1);
});
