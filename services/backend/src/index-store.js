const db = require('./db');

async function enqueue(url, depth = 0, now = false) {
  const parsed = new URL(url);
  return db.query(
    `INSERT INTO frontier(url,host,depth)
     SELECT $1,$2,$3
     WHERE (SELECT count(*) FROM frontier WHERE host=$2) < 200
        OR EXISTS (SELECT 1 FROM frontier WHERE url=$1)
     ON CONFLICT(url) DO UPDATE SET
       next_at=CASE WHEN $4 THEN LEAST(frontier.next_at,now()) ELSE frontier.next_at END,
       depth=LEAST(frontier.depth,EXCLUDED.depth)`,
    [parsed.href, parsed.host, depth, now]
  );
}

async function claimNext() {
  const { rows } = await db.query(
    `WITH candidate AS (
       SELECT url FROM frontier WHERE next_at <= now()
       ORDER BY next_at,created_at FOR UPDATE SKIP LOCKED LIMIT 1
     )
     DELETE FROM frontier f USING candidate c
     WHERE f.url=c.url
     RETURNING f.url,f.depth,f.attempts`
  );
  return rows[0] || null;
}

async function retry(url, depth, delaySeconds = 300) {
  return db.query(
    `INSERT INTO frontier(url,host,depth,next_at,attempts)
     VALUES($1,$2,$3,now()+($4 * interval '1 second'),1)
     ON CONFLICT(url) DO UPDATE SET
       next_at=GREATEST(frontier.next_at,EXCLUDED.next_at),
       attempts=frontier.attempts+1`,
    [url,new URL(url).host,depth,delaySeconds]
  );
}

async function save(page) {
  return db.query(
    `INSERT INTO pages(url,title,description,body,hash)
     VALUES($1,$2,$3,$4,$5)
     ON CONFLICT(url) DO UPDATE SET
       title=EXCLUDED.title,description=EXCLUDED.description,
       body=EXCLUDED.body,hash=EXCLUDED.hash,crawled_at=now(),
       changed_at=CASE WHEN pages.hash=EXCLUDED.hash THEN pages.changed_at ELSE now() END`,
    [page.url,page.title || '',page.description || '',page.body || '',page.hash]
  );
}

async function search(query,page=1) {
  const safePage=Math.min(Math.max(Number.parseInt(page,10)||1,1),50);
  const {rows}=await db.query(
    `SELECT url,title,description,left(body,240) AS extract
     FROM pages,websearch_to_tsquery('simple',$1) query
     WHERE search @@ query
     ORDER BY ts_rank_cd(search,query) DESC,url
     LIMIT 11 OFFSET $2`,
    [query,(safePage-1)*10]
  );
  return rows;
}

module.exports={enqueue,claimNext,retry,save,search};
