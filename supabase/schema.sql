-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Quizzes Table
create table quizzes (
  id uuid default uuid_generate_v4() primary key,
  maker_id uuid references auth.users not null,
  title text not null,
  description text,
  time_limit integer default 60, -- internal time in minutes or seconds
  is_published boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Questions Table
create table questions (
  id uuid default uuid_generate_v4() primary key,
  quiz_id uuid references quizzes(id) on delete cascade not null,
  text text not null,
  image_url text,
  points integer default 1,
  order_index integer not null
);

-- Options Table
create table options (
  id uuid default uuid_generate_v4() primary key,
  question_id uuid references questions(id) on delete cascade not null,
  text text not null,
  is_correct boolean default false
);

-- Submissions Table
create table submissions (
  id uuid default uuid_generate_v4() primary key,
  quiz_id uuid references quizzes(id) on delete cascade not null,
  taker_name text not null,
  score integer not null,
  total_points integer not null,
  answers jsonb not null, -- Stores the selected option IDs
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Row Level Security (RLS) Setup

-- Quizzes RLS
alter table quizzes enable row level security;
create policy "Makers can view their own quizzes" on quizzes for select using (auth.uid() = maker_id);
create policy "Makers can insert their own quizzes" on quizzes for insert with check (auth.uid() = maker_id);
create policy "Makers can update their own quizzes" on quizzes for update using (auth.uid() = maker_id);
create policy "Makers can delete their own quizzes" on quizzes for delete using (auth.uid() = maker_id);
-- Takers can view published quizzes
create policy "Anyone can view published quizzes" on quizzes for select using (is_published = true);

-- Questions RLS
alter table questions enable row level security;
create policy "Makers can manage questions for their quizzes" on questions for all using (
  exists (select 1 from quizzes where quizzes.id = questions.quiz_id and quizzes.maker_id = auth.uid())
);
create policy "Anyone can view questions for published quizzes" on questions for select using (
  exists (select 1 from quizzes where quizzes.id = questions.quiz_id and quizzes.is_published = true)
);

-- Options RLS
alter table options enable row level security;
create policy "Makers can manage options for their questions" on options for all using (
  exists (select 1 from questions join quizzes on questions.quiz_id = quizzes.id where questions.id = options.question_id and quizzes.maker_id = auth.uid())
);
-- Takers should only be able to view options, not necessarily which one is correct during the test (handled by omitting is_correct in API if possible, but basic read access is needed)
create policy "Anyone can view options for published quizzes" on options for select using (
  exists (select 1 from questions join quizzes on questions.quiz_id = quizzes.id where questions.id = options.question_id and quizzes.is_published = true)
);

-- Submissions RLS
alter table submissions enable row level security;
-- Takers can insert their submissions (anonymous insert allowed for this table)
create policy "Anyone can insert submissions" on submissions for insert with check (true);
-- Makers can view submissions for their quizzes
create policy "Makers can view submissions for their quizzes" on submissions for select using (
  exists (select 1 from quizzes where quizzes.id = submissions.quiz_id and quizzes.maker_id = auth.uid())
);

-- =====================================
-- STORAGE SETUP (For Question Images)
-- =====================================

-- Note: You may need to create this bucket manually in the Supabase Dashboard
-- if you don't run this via the SQL editor as a superuser.
insert into storage.buckets (id, name, public) 
values ('question-images', 'question-images', true)
on conflict (id) do nothing;

create policy "Makers can upload question images" 
  on storage.objects for insert 
  with check (bucket_id = 'question-images' and auth.uid() is not null);

create policy "Makers can update their question images" 
  on storage.objects for update 
  using (bucket_id = 'question-images' and auth.uid() = owner);

create policy "Makers can delete their question images" 
  on storage.objects for delete 
  using (bucket_id = 'question-images' and auth.uid() = owner);

create policy "Anyone can view question images" 
  on storage.objects for select 
  using (bucket_id = 'question-images');