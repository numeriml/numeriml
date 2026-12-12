import { neon } from '@neondatabase/serverless';

const COOKIE_NAME = 'numeriml_session';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

function withSecurityHeaders(res) {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!h.has(k)) h.set(k, v);
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS, ...headers }
  });
}

function getSecret(env) {
  return env.AUTH_SECRET || 'dev-local-numeriml-secret-change-in-prod';
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function signToken(payload, secret) {
  const enc = new TextEncoder();
  const body = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [body, sigStr] = token.split('.');
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('HMAC', key, fromBase64Url(sigStr), enc.encode(body));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
  if (payload.exp && Date.now() > payload.exp) return null;
  return payload;
}

async function hashPassword(password, saltHex = null) {
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)))
    : crypto.getRandomValues(new Uint8Array(16));
  const outSalt = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  const hashHex = Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return { hashHex, saltHex: outSalt };
}

function parseCookies(req) {
  const raw = req.headers.get('Cookie') || '';
  const out = {};
  raw.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}

function sessionCookie(token, maxAge = 604800) {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

async function getAuthUser(request, env, sql) {
  const cookies = parseCookies(request);
  const payload = await verifyToken(cookies[COOKIE_NAME], getSecret(env));
  if (!payload || !payload.uid) return null;
  const rows = await sql`
    SELECT id, full_name, college_email, personal_email, contact_phone,
           program, discipline, enrollment_year, graduation_year,
           username, username_display, role
    FROM users WHERE id = ${payload.uid} LIMIT 1
  `;
  return rows[0] || null;
}

async function getPermittedModules(sql, userId, courseId, isAdmin) {
  const modules = await sql`
    SELECT m.* FROM course_modules m
    WHERE m.course_id = ${courseId} AND (${isAdmin} OR m.is_visible = TRUE)
    ORDER BY m.sort_order ASC
  `;
  if (isAdmin) return modules;

  const accessRows = await sql`
    SELECT gca.allowed_module_ids
    FROM group_memberships gm
    JOIN cohort_groups cg ON cg.id = gm.group_id AND cg.is_active = TRUE
    JOIN group_course_access gca ON gca.group_id = cg.id AND gca.course_id = ${courseId}
    WHERE gm.user_id = ${userId}
      AND (cg.expires_at IS NULL OR cg.expires_at > NOW())
  `;
  if (accessRows.length === 0) return [];
  const allowAll = accessRows.some((r) => r.allowed_module_ids === null);
  if (allowAll) return modules;
  const allowedSet = new Set(accessRows.flatMap((r) => r.allowed_module_ids || []));
  return modules.filter((m) => allowedSet.has(m.id));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const sql = neon(env.DATABASE_URL);

    // 1. API Routes
    if (pathname.startsWith('/api/')) {
      try {
        if (pathname === '/api/auth/register' && request.method === 'POST') {
          const body = await request.json();
          const {
            fullName, collegeEmail, personalEmail, contactPhone,
            program, programOther, discipline, disciplineOther,
            enrollmentYear, graduationYear, username, password, registrationCode
          } = body;

          if (!fullName || !collegeEmail || !personalEmail || !program || !discipline || !enrollmentYear || !graduationYear || !username || !password || !registrationCode) {
            return json({ error: 'All required fields must be filled.' }, 400);
          }
          if (String(password).length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400);
          if (Number(graduationYear) < Number(enrollmentYear)) {
            return json({ error: 'Passing out year must be >= enrollment year.' }, 400);
          }

          const code = String(registrationCode).trim().toUpperCase();
          const grpRows = await sql`
            SELECT cg.*, (SELECT COUNT(*)::int FROM group_memberships gm WHERE gm.group_id = cg.id) AS seat_count
            FROM cohort_groups cg WHERE cg.registration_code = ${code} LIMIT 1
          `;
          if (grpRows.length === 0) return json({ error: 'Invalid registration code.' }, 400);
          const grp = grpRows[0];
          if (!grp.is_active) return json({ error: 'This registration code is inactive.' }, 400);
          if (grp.expires_at && new Date(grp.expires_at) < new Date()) return json({ error: 'This registration code has expired.' }, 400);
          if (grp.max_seats && grp.seat_count >= grp.max_seats) return json({ error: 'This cohort group is full.' }, 400);

          const canonUser = String(username).trim().toLowerCase();
          const { hashHex, saltHex } = await hashPassword(password);

          const inserted = await sql`
            INSERT INTO users (
              full_name, college_email, personal_email, contact_phone,
              program, program_other, discipline, discipline_other,
              enrollment_year, graduation_year, username, username_display,
              password_hash, password_salt, role
            ) VALUES (
              ${fullName.trim()}, ${collegeEmail.trim().toLowerCase()}, ${personalEmail.trim().toLowerCase()},
              ${contactPhone ? contactPhone.trim() : null},
              ${program}, ${programOther || null}, ${discipline}, ${disciplineOther || null},
              ${Number(enrollmentYear)}, ${Number(graduationYear)}, ${canonUser}, ${username.trim()},
              ${hashHex}, ${saltHex}, 'student'
            )
            RETURNING id, full_name, username, username_display, role
          `;
          const user = inserted[0];
          await sql`INSERT INTO group_memberships (user_id, group_id) VALUES (${user.id}, ${grp.id})`;

          const token = await signToken({ uid: user.id, role: user.role, exp: Date.now() + 7 * 86400000 }, getSecret(env));
          return json({ ok: true, user }, 201, { 'Set-Cookie': sessionCookie(token) });
        }

        if (pathname === '/api/auth/login' && request.method === 'POST') {
          const { identifier, password } = await request.json();
          if (!identifier || !password) return json({ error: 'Username/email and password required.' }, 400);
          const key = String(identifier).trim().toLowerCase();
          const rows = await sql`
            SELECT * FROM users WHERE username = ${key} OR college_email = ${key} LIMIT 1
          `;
          if (rows.length === 0) return json({ error: 'Invalid credentials.' }, 401);
          const u = rows[0];
          const { hashHex } = await hashPassword(password, u.password_salt);
          if (hashHex !== u.password_hash) return json({ error: 'Invalid credentials.' }, 401);

          const token = await signToken({ uid: u.id, role: u.role, exp: Date.now() + 7 * 86400000 }, getSecret(env));
          return json({ ok: true, user: { id: u.id, full_name: u.full_name, username: u.username, role: u.role } }, 200, {
            'Set-Cookie': sessionCookie(token)
          });
        }

        if (pathname === '/api/auth/logout' && request.method === 'POST') {
          return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
        }

        const user = await getAuthUser(request, env, sql);
        if (pathname === '/api/auth/me') {
          if (!user) return json({ error: 'Unauthorized' }, 401);
          const groups = await sql`
            SELECT cg.id, cg.name, cg.registration_code
            FROM group_memberships gm
            JOIN cohort_groups cg ON cg.id = gm.group_id
            WHERE gm.user_id = ${user.id} AND cg.is_active = TRUE
          `;
          return json({ user, groups });
        }

        if (!user) return json({ error: 'Unauthorized' }, 401);

        if (pathname === '/api/groups/redeem' && request.method === 'POST') {
          const { registrationCode } = await request.json();
          const code = String(registrationCode || '').trim().toUpperCase();
          const grpRows = await sql`
            SELECT cg.*, (SELECT COUNT(*)::int FROM group_memberships gm WHERE gm.group_id = cg.id) AS seat_count
            FROM cohort_groups cg WHERE cg.registration_code = ${code} LIMIT 1
          `;
          if (grpRows.length === 0) return json({ error: 'Invalid registration code.' }, 400);
          const grp = grpRows[0];
          if (!grp.is_active) return json({ error: 'Group is inactive.' }, 400);
          if (grp.expires_at && new Date(grp.expires_at) < new Date()) return json({ error: 'Code expired.' }, 400);
          if (grp.max_seats && grp.seat_count >= grp.max_seats) return json({ error: 'Group is full.' }, 400);

          await sql`INSERT INTO group_memberships (user_id, group_id) VALUES (${user.id}, ${grp.id}) ON CONFLICT DO NOTHING`;
          return json({ ok: true, group: { id: grp.id, name: grp.name, registration_code: grp.registration_code } });
        }

        if (pathname === '/api/courses' && request.method === 'GET') {
          const courses = user.role === 'admin'
            ? await sql`SELECT * FROM courses WHERE is_visible = TRUE ORDER BY sort_order ASC`
            : await sql`
                SELECT DISTINCT c.* FROM courses c
                JOIN group_course_access gca ON gca.course_id = c.id
                JOIN group_memberships gm ON gm.group_id = gca.group_id
                JOIN cohort_groups cg ON cg.id = gm.group_id AND cg.is_active = TRUE
                WHERE gm.user_id = ${user.id} AND c.is_visible = TRUE
                ORDER BY c.sort_order ASC
              `;
          return json({ courses });
        }

        const courseMatch = pathname.match(/^\/api\/courses\/([^/]+)$/);
        if (courseMatch && request.method === 'GET') {
          const courseId = decodeURIComponent(courseMatch[1]);
          const cRows = await sql`SELECT * FROM courses WHERE id = ${courseId} LIMIT 1`;
          if (cRows.length === 0) return json({ error: 'Course not found' }, 404);
          const modules = await getPermittedModules(sql, user.id, courseId, user.role === 'admin');
          if (modules.length === 0 && user.role !== 'admin') return json({ error: 'Forbidden' }, 403);

          const progress = await sql`SELECT module_id, last_slide_index, completed FROM lesson_progress WHERE user_id = ${user.id} AND course_id = ${courseId}`;
          const revRows = await sql`SELECT rating, feedback, created_at FROM course_reviews WHERE user_id = ${user.id} AND course_id = ${courseId} LIMIT 1`;
          const aggRows = await sql`SELECT COALESCE(AVG(rating), 0)::numeric(3,2) AS avg_rating, COUNT(*)::int AS review_count FROM course_reviews WHERE course_id = ${courseId}`;

          return json({
            course: cRows[0],
            modules,
            progress,
            hasReviewed: revRows.length > 0,
            myReview: revRows[0] || null,
            avgRating: Number(aggRows[0].avg_rating),
            reviewCount: aggRows[0].review_count
          });
        }

        if (pathname === '/api/progress' && request.method === 'POST') {
          const { courseId, moduleId, lastSlideIndex, completed } = await request.json();
          await sql`
            INSERT INTO lesson_progress (user_id, course_id, module_id, last_slide_index, completed, updated_at)
            VALUES (${user.id}, ${courseId}, ${moduleId}, ${Number(lastSlideIndex || 0)}, ${Boolean(completed)}, NOW())
            ON CONFLICT (user_id, module_id)
            DO UPDATE SET last_slide_index = EXCLUDED.last_slide_index, completed = EXCLUDED.completed, updated_at = NOW()
          `;
          return json({ ok: true });
        }

        if (pathname === '/api/labs/submit' && request.method === 'POST') {
          const { courseId = 'math-modeling-01', labId = 'lab-suspension', score, passed, totalBenchmarks, metrics = {} } = await request.json();
          const normLabId = labId === 'suspension-lab' ? 'lab-suspension' : labId === 'vision-lab-02' ? 'vision-lab' : labId;
          await sql`
            INSERT INTO lab_submissions (user_id, course_id, lab_id, score, passed_count, total_benchmarks, metrics_json)
            VALUES (${user.id}, ${courseId}, ${normLabId}, ${Number(score)}, ${Number(passed)}, ${Number(totalBenchmarks)}, ${JSON.stringify(metrics)}::jsonb)
          `;
          return json({ ok: true });
        }

        if (pathname === '/api/leaderboards' && request.method === 'GET') {
          const courseId = url.searchParams.get('courseId') || 'math-modeling-01';
          const labId = url.searchParams.get('labId') || 'combined';
          const scope = url.searchParams.get('scope') || 'all';

          let groupIds = [];
          if (scope === 'group') {
            const gRows = await sql`SELECT group_id FROM group_memberships WHERE user_id = ${user.id}`;
            groupIds = gRows.map((r) => r.group_id);
            if (groupIds.length === 0) return json({ rows: [] });
          }

          if (labId === 'combined') {
            const rows = scope === 'group'
              ? await sql`
                  WITH best_per_lab AS (
                    SELECT DISTINCT ON (user_id, lab_id) user_id, lab_id, score, passed_count, total_benchmarks, submitted_at
                    FROM lab_submissions WHERE course_id = ${courseId}
                    ORDER BY user_id, lab_id, score DESC, submitted_at ASC
                  )
                  SELECT u.full_name, u.username_display, u.program, u.discipline, u.graduation_year,
                         ROUND(AVG(b.score), 2) AS best_score, SUM(b.passed_count)::int AS passed_count,
                         SUM(b.total_benchmarks)::int AS total_benchmarks, MAX(b.submitted_at) AS submitted_at
                  FROM best_per_lab b
                  JOIN users u ON u.id = b.user_id
                  JOIN group_memberships gm ON gm.user_id = u.id AND gm.group_id = ANY(${groupIds}::uuid[])
                  GROUP BY u.id
                  ORDER BY best_score DESC, submitted_at ASC
                  LIMIT 100
                `
              : await sql`
                  WITH best_per_lab AS (
                    SELECT DISTINCT ON (user_id, lab_id) user_id, lab_id, score, passed_count, total_benchmarks, submitted_at
                    FROM lab_submissions WHERE course_id = ${courseId}
                    ORDER BY user_id, lab_id, score DESC, submitted_at ASC
                  )
                  SELECT u.full_name, u.username_display, u.program, u.discipline, u.graduation_year,
                         ROUND(AVG(b.score), 2) AS best_score, SUM(b.passed_count)::int AS passed_count,
                         SUM(b.total_benchmarks)::int AS total_benchmarks, MAX(b.submitted_at) AS submitted_at
                  FROM best_per_lab b
                  JOIN users u ON u.id = b.user_id
                  GROUP BY u.id
                  ORDER BY best_score DESC, submitted_at ASC
                  LIMIT 100
                `;
            return json({ rows });
          } else {
            const rows = scope === 'group'
              ? await sql`
                  SELECT DISTINCT ON (u.id) u.full_name, u.username_display, u.program, u.discipline, u.graduation_year,
                         ls.score AS best_score, ls.passed_count, ls.total_benchmarks, ls.submitted_at
                  FROM lab_submissions ls
                  JOIN users u ON u.id = ls.user_id
                  JOIN group_memberships gm ON gm.user_id = u.id AND gm.group_id = ANY(${groupIds}::uuid[])
                  WHERE ls.course_id = ${courseId} AND ls.lab_id = ${labId}
                  ORDER BY u.id, ls.score DESC, ls.submitted_at ASC
                `
              : await sql`
                  SELECT DISTINCT ON (u.id) u.full_name, u.username_display, u.program, u.discipline, u.graduation_year,
                         ls.score AS best_score, ls.passed_count, ls.total_benchmarks, ls.submitted_at
                  FROM lab_submissions ls
                  JOIN users u ON u.id = ls.user_id
                  WHERE ls.course_id = ${courseId} AND ls.lab_id = ${labId}
                  ORDER BY u.id, ls.score DESC, ls.submitted_at ASC
                `;
            rows.sort((a, b) => Number(b.best_score) - Number(a.best_score) || new Date(a.submitted_at) - new Date(b.submitted_at));
            return json({ rows: rows.slice(0, 100) });
          }
        }

        if (pathname === '/api/reviews' && request.method === 'POST') {
          const { courseId = 'math-modeling-01', rating, feedback } = await request.json();
          if (!rating || rating < 1 || rating > 5 || !String(feedback || '').trim()) {
            return json({ error: 'Rating (1-5) and feedback are required.' }, 400);
          }
          await sql`
            INSERT INTO course_reviews (user_id, course_id, rating, feedback)
            VALUES (${user.id}, ${courseId}, ${Number(rating)}, ${String(feedback).trim()})
            ON CONFLICT (user_id, course_id)
            DO UPDATE SET rating = EXCLUDED.rating, feedback = EXCLUDED.feedback, created_at = NOW()
          `;
          return json({ ok: true });
        }

        // Admin APIs
        if (pathname.startsWith('/api/admin/')) {
          if (user.role !== 'admin') return json({ error: 'Forbidden: Admin required' }, 403);

          if (pathname === '/api/admin/groups' && request.method === 'GET') {
            const groups = await sql`
              SELECT cg.*, (SELECT COUNT(*)::int FROM group_memberships gm WHERE gm.group_id = cg.id) AS seat_count
              FROM cohort_groups cg ORDER BY cg.created_at DESC
            `;
            return json({ groups });
          }

          if (pathname === '/api/admin/groups' && request.method === 'POST') {
            const { name, registrationCode, description, maxSeats, expiresAt, courseId = 'math-modeling-01' } = await request.json();
            const code = String(registrationCode).trim().toUpperCase();
            const rows = await sql`
              INSERT INTO cohort_groups (name, registration_code, description, max_seats, expires_at)
              VALUES (${name}, ${code}, ${description || null}, ${maxSeats ? Number(maxSeats) : null}, ${expiresAt || null})
              RETURNING *
            `;
            await sql`INSERT INTO group_course_access (group_id, course_id, allowed_module_ids) VALUES (${rows[0].id}, ${courseId}, NULL) ON CONFLICT DO NOTHING`;
            return json({ group: rows[0] }, 201);
          }

          const grpPatch = pathname.match(/^\/api\/admin\/groups\/([^/]+)$/);
          if (grpPatch && request.method === 'PATCH') {
            const { isActive } = await request.json();
            await sql`UPDATE cohort_groups SET is_active = ${Boolean(isActive)} WHERE id = ${grpPatch[1]}`;
            return json({ ok: true });
          }

          if (pathname === '/api/admin/courses' && request.method === 'GET') {
            const courses = await sql`SELECT * FROM courses ORDER BY sort_order ASC`;
            const modules = await sql`SELECT * FROM course_modules ORDER BY sort_order ASC`;
            return json({ courses, modules });
          }

          if (pathname === '/api/admin/modules' && request.method === 'POST') {
            const { id, courseId = 'math-modeling-01', moduleType = 'lab', codeLabel, title, fragmentPath, cssPath, standalonePath, sortOrder = 10, requiresReview = false } = await request.json();
            const rows = await sql`
              INSERT INTO course_modules (id, course_id, module_type, code_label, title, fragment_path, css_path, standalone_path, sort_order, is_visible, requires_review)
              VALUES (${id}, ${courseId}, ${moduleType}, ${codeLabel}, ${title}, ${fragmentPath || null}, ${cssPath || null}, ${standalonePath || null}, ${Number(sortOrder)}, TRUE, ${Boolean(requiresReview)})
              RETURNING *
            `;
            return json({ module: rows[0] }, 201);
          }

          const modPatch = pathname.match(/^\/api\/admin\/modules\/([^/]+)$/);
          if (modPatch && request.method === 'PATCH') {
            const { isVisible, requiresReview } = await request.json();
            if (typeof isVisible === 'boolean') {
              await sql`UPDATE course_modules SET is_visible = ${isVisible} WHERE id = ${modPatch[1]}`;
            }
            if (typeof requiresReview === 'boolean') {
              await sql`UPDATE course_modules SET requires_review = ${requiresReview} WHERE id = ${modPatch[1]}`;
            }
            return json({ ok: true });
          }

          if (pathname === '/api/admin/students' && request.method === 'GET') {
            const students = await sql`
              SELECT u.id, u.full_name, u.college_email, u.personal_email, u.contact_phone,
                     u.program, u.program_other, u.discipline, u.discipline_other,
                     u.enrollment_year, u.graduation_year, u.username_display, u.role, u.created_at,
                     COALESCE(STRING_AGG(cg.registration_code, ', '), '') AS group_codes
              FROM users u
              LEFT JOIN group_memberships gm ON gm.user_id = u.id
              LEFT JOIN cohort_groups cg ON cg.id = gm.group_id
              GROUP BY u.id
              ORDER BY u.created_at DESC
            `;
            return json({ students });
          }

          if (pathname === '/api/admin/reviews' && request.method === 'GET') {
            const reviews = await sql`
              SELECT r.*, u.full_name, u.username_display, u.program, u.discipline
              FROM course_reviews r
              JOIN users u ON u.id = r.user_id
              ORDER BY r.created_at DESC
            `;
            return json({ reviews });
          }

          if (pathname === '/api/admin/leaderboards' && request.method === 'DELETE') {
            const courseId = url.searchParams.get('courseId') || 'math-modeling-01';
            const labId = url.searchParams.get('labId');
            if (labId && labId !== 'combined') {
              await sql`DELETE FROM lab_submissions WHERE course_id = ${courseId} AND lab_id = ${labId}`;
            } else {
              await sql`DELETE FROM lab_submissions WHERE course_id = ${courseId}`;
            }
            return json({ ok: true });
          }
        }

        return json({ error: 'Not Found' }, 404);
      } catch (err) {
        return json({ error: err.message || 'Server error' }, 500);
      }
    }

    // 2. Protected Static Asset Gating
    const isHtmlPage = pathname === '/course.html' || pathname === '/course-overview.html' || pathname === '/admin.html' || pathname.endsWith('/standalone.html');
    const isProtectedAsset =
      isHtmlPage ||
      pathname.startsWith('/sections/') ||
      pathname.startsWith('/js/sims/') ||
      pathname.startsWith('/labs/');

    if (isProtectedAsset) {
      const user = await getAuthUser(request, env, sql);
      if (!user) {
        if (isHtmlPage) {
          const next = encodeURIComponent(pathname + url.search);
          return Response.redirect(`${url.origin}/login.html?next=${next}`, 302);
        }
        return new Response('Unauthorized', { status: 401 });
      }

      if (pathname === '/admin.html' && user.role !== 'admin') {
        return new Response('Forbidden: Admin access required', { status: 403 });
      }

      if (user.role !== 'admin' && (pathname.startsWith('/sections/') || pathname.startsWith('/labs/'))) {
        const modRows = await sql`
          SELECT * FROM course_modules
          WHERE fragment_path = ${'.' + pathname} OR standalone_path = ${'.' + pathname}
          LIMIT 1
        `;
        if (modRows.length > 0) {
          const mod = modRows[0];
          if (!mod.is_visible) return new Response('Forbidden: Module hidden', { status: 403 });
          const permitted = await getPermittedModules(sql, user.id, mod.course_id, false);
          if (!permitted.some((m) => m.id === mod.id)) {
            return new Response('Forbidden: Cohort access required', { status: 403 });
          }
          if (mod.requires_review) {
            const rev = await sql`SELECT 1 FROM course_reviews WHERE user_id = ${user.id} AND course_id = ${mod.course_id} LIMIT 1`;
            if (rev.length === 0) return new Response('Forbidden: Review required', { status: 403 });
          }
        }
      }
    }

    return withSecurityHeaders(await env.ASSETS.fetch(request));
  }
};
