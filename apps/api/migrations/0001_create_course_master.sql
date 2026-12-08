-- 授業マスタ（ADR 0009）。授業データは公開情報なので平文で保存する

CREATE TABLE terms (
  id TEXT PRIMARY KEY, -- 例: 2026-fall
  year INTEGER NOT NULL,
  semester TEXT NOT NULL CHECK (semester IN ('spring', 'fall')),
  CHECK (id = year || '-' || semester)
);

-- 値は packages/shared の departmentSchema・facultySchema・campusSchema と合わせる
CREATE TABLE departments (
  code TEXT PRIMARY KEY,
  faculty TEXT NOT NULL,
  campus TEXT NOT NULL CHECK (campus IN ('yokohama', 'setagaya')),
  name TEXT NOT NULL,
  short_name TEXT UNIQUE -- 時間割表の略称（例: 環創）
);

-- 科目（学期をまたいで同じもの）。同一性の決め方は未確定（ADR 0009）
CREATE TABLE subjects (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  credits REAL CHECK (credits >= 0),
  category TEXT
);

-- 開講授業（講義コード）
CREATE TABLE courses (
  id INTEGER PRIMARY KEY,
  term_id TEXT NOT NULL REFERENCES terms (id),
  code TEXT NOT NULL,
  subject_id INTEGER NOT NULL REFERENCES subjects (id),
  campus TEXT NOT NULL CHECK (campus IN ('yokohama', 'setagaya')),
  name TEXT NOT NULL, -- 「再・」を外した科目名
  is_retake INTEGER NOT NULL CHECK (is_retake IN (0, 1)),
  class_label TEXT,
  note TEXT, -- 備考
  removed_at TEXT,
  UNIQUE (term_id, code)
);

CREATE INDEX courses_subject_id ON courses (subject_id);

-- 授業 × Q × 曜限。後期の「月1」は Q3・Q4 の2行
CREATE TABLE course_slots (
  course_id INTEGER NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  quarter TEXT NOT NULL CHECK (quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
  day TEXT NOT NULL CHECK (day IN ('mon', 'tue', 'wed', 'thu', 'fri', 'sat')),
  period INTEGER NOT NULL CHECK (period BETWEEN 1 AND 7),
  room TEXT,
  PRIMARY KEY (course_id, quarter, day, period)
);

CREATE TABLE course_instructors (
  course_id INTEGER NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (course_id, position)
);

-- 授業 × 学科 × 学年（時間割表の「学科」「年」の組み合わせ）
-- 共通授業でも受講対象は学科ごとに違う（例: 環創 対象[25-15]、環経 対象[25-16]）
CREATE TABLE course_targets (
  course_id INTEGER NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  department_code TEXT NOT NULL REFERENCES departments (code),
  year INTEGER NOT NULL CHECK (year BETWEEN 1 AND 6),
  eligibility_note TEXT, -- 受講対象/再履修者科目名（原文）
  PRIMARY KEY (course_id, department_code, year)
);

CREATE INDEX course_targets_department ON course_targets (department_code, year);

-- 取り込みの記録。配信の ETag に sha256 を使う
CREATE TABLE course_imports (
  id INTEGER PRIMARY KEY,
  term_id TEXT NOT NULL REFERENCES terms (id),
  source TEXT NOT NULL, -- 例: r2 / migration
  r2_key TEXT, -- R2 から取り込んだときのキー
  sha256 TEXT NOT NULL,
  imported_at TEXT NOT NULL
);

INSERT INTO departments (code, faculty, campus, name, short_name) VALUES
  ('mechanical-engineering', 'science-engineering', 'setagaya', '機械工学科', NULL),
  ('mechanical-systems-engineering', 'science-engineering', 'setagaya', '機械システム工学科', NULL),
  ('electrical-electronic-communication', 'science-engineering', 'setagaya', '電気電子通信工学科', NULL),
  ('medical-engineering', 'science-engineering', 'setagaya', '医用工学科', NULL),
  ('applied-chemistry', 'science-engineering', 'setagaya', '応用化学科', NULL),
  ('nuclear-safety-engineering', 'science-engineering', 'setagaya', '原子力安全工学科', NULL),
  ('natural-sciences', 'science-engineering', 'setagaya', '自然科学科', NULL),
  ('architecture', 'architecture-urban-design', 'setagaya', '建築学科', NULL),
  ('urban-engineering', 'architecture-urban-design', 'setagaya', '都市工学科', NULL),
  ('computer-science', 'computer-science', 'setagaya', '情報科学科', NULL),
  ('intelligent-systems', 'computer-science', 'setagaya', '知能情報工学科', NULL),
  ('urban-life-studies', 'urban-life-studies', 'setagaya', '都市生活学科', NULL),
  ('human-life-sciences', 'human-life-sciences', 'setagaya', '人間科学科', NULL),
  ('env-creation', 'environmental-studies', 'yokohama', '環境創生学科', '環創'),
  ('env-management-systems', 'environmental-studies', 'yokohama', '環境経営システム学科', '環経'),
  ('social-media', 'media-informatics', 'yokohama', '社会メディア学科', '社メ'),
  ('information-systems', 'media-informatics', 'yokohama', '情報システム学科', '情シ'),
  ('design-data-science', 'design-data-science', 'yokohama', 'デザイン・データ科学科', 'デ科');
