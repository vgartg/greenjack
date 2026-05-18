/** Short word lists for `fuzz` and `jwt crack`. Real ones have millions of lines, the idea is the same. */
export const PATHS = `admin api app.js app.log backup backup.zip config config.bak config.json config.php config.php.bak
config.php~ config.yml console dashboard db.sql debug docs .env .git/HEAD .git/config health help index.html index.php
info journal login logs manage metrics old package.json phpinfo.php private readme.txt README.md robots.txt search
secret server-status service sitemap.xml staff static status swagger.json test tmp upload users v1 v2 web.config`.split(/\s+/);

export const WORDS = `123456 password 12345678 qwerty 123456789 12345 1234 111111 1234567 dragon 123123 baseball abc123
football monkey letmein 696969 shadow master 666666 qwertyuiop 123321 mustang 1234567890 michael 654321 superman
1qaz2wsx 7777777 121212 000000 qazwsx 123qwe killer trustno1 jordan jennifer zxcvbnm asdfgh hunter buster soccer
harley batman andrew tigger sunshine iloveyou 2000 charlie robert thomas hockey ranger daniel starwars klaster 112233
george computer michelle jessica pepper 1111 zxcvbn 555555 11111111 131313 freedom 777777 pass maggie 159753 aaaaaa
ginger princess joshua cheese amanda summer love ashley nicole chelsea biteme matthew access yankees 987654321 dallas
austin thunder taylor matrix secret changeme admin root default token jwt key private test demo welcome winter spring
autumn harbour harbor seagull lighthouse anchor captain sailor ocean marina sunset orange traffic signal green
supersecret mysecret secretkey your-256-bit-secret s3cr3t passw0rd p@ssw0rd qwerty123 admin123 letmein1`.split(/\s+/);
