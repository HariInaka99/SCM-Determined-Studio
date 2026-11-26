-- Dijalankan di proyek Supabase (pg_cron tersedia di Database > Extensions). Tidak diuji pada PostgreSQL lokal.
create extension if not exists pg_cron;
select cron.schedule('release-expired-reservations', '*/30 * * * *', $$select private.release_expired_reservations();$$);
