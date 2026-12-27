# Backups

`scripts/backup.sh` saves everything Tibu can't recreate:

- the central database and every facility's database,
- uploaded files (licences, receipts, logos, photos),
- the server's `.env`, because its `APP_KEY` opens the encrypted columns.

Each backup is encrypted (AES-256) with one key. Without that key nobody can
open a backup, including you, so it must be saved somewhere other than the server.

| When (Nairobi time) | What |
|---|---|
| Every night, 02:15 | Back up, then copy off the server if that is set up |
| Sundays, 03:30 | Restore the newest backup into a scratch database and compare it with what was saved. Uses the off-site copy when there is one |
| Every morning, 08:20 | Email all superadmins if a backup failed, stopped or didn't restore |

The state is also shown at the top of `/control`. The schedule is in
`routes/console.php` and starts once `setup` has been run. Backups are kept 14
days in `~/backups/tibu/`; the log is `shared/storage/logs/backup.log`.

## Set up

Run these as the site's user, over SSH.

```bash
cd ~/web/tibu.okjtech.co.ke/private/tibu/current
```

```bash
bash scripts/backup.sh setup
```

It shows the key once and asks for its last 6 characters, to be sure it is
saved. Then it makes a backup and proves that it restores.

### Copies off the server

Any S3-compatible storage works (Cloudflare R2, Backblaze B2, Wasabi, Amazon
S3). Patient data leaves the server only encrypted, but still choose the
provider and region with your data-protection duties in mind.

1. Create a **private** bucket, used for nothing else.
2. Turn on versioning or object lock, so that someone who gets into the server
   can't erase the copies too.
3. Add a lifecycle rule that deletes files after 90 days. The script never
   deletes anything from the bucket.
4. Create an access key for that bucket only, allowed to list, read and write.
5. As root, install the copy tool:

   ```bash
   apt install rclone
   ```

6. As the site's user:

   ```bash
   bash scripts/backup.sh setup-offsite
   ```

## Restore

See what there is:

```bash
bash scripts/backup.sh list
```

One database (it asks first, and keeps a copy of the current one):

```bash
bash scripts/backup.sh restore-db <database> <backup>
```

Uploaded files, into a new folder to copy from:

```bash
bash scripts/backup.sh restore-files ~/restored-files <backup>
```

If the backup is only off the server, run `backup.sh fetch <backup>` first.
Leave `<backup>` out to use the newest.

After restoring an older backup, bring its tables up to date:

```bash
php artisan migrate --force && php artisan tenants:migrate --force
```

## The server is lost

1. Build a new server and do steps 1 to 3 of the first deploy in
   [`DEPLOYMENT.md`](DEPLOYMENT.md), with the same database names. Install
   `gnupg` and `rclone`. Copy `scripts/backup.sh` from this repository to it.
2. Put the key back (paste it, press Enter, then Ctrl+D):

   ```bash
   mkdir -p ~/.config/tibu-backup && chmod 700 ~/.config/tibu-backup && (umask 077; cat > ~/.config/tibu-backup/key)
   ```

3. Download the newest backup from the bucket's website into
   `~/backups/tibu/<backup>/`.
4. Get the settings back, then correct the database password in them:

   ```bash
   bash backup.sh restore-env ~/web/tibu.okjtech.co.ke/private/tibu/shared/.env
   ```

5. `restore-db` the central database, then each facility's. Then
   `restore-files`, and copy the result into `shared/storage/`.
6. Deploy, then run `setup` and `setup-offsite` again.
