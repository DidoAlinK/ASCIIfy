import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function api(path, { method = "GET", json, form } = {}) {
  const token = localStorage.getItem("token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (json) headers["Content-Type"] = "application/json";
  const res = await fetch(API + path, { method, headers, body: json ? JSON.stringify(json) : form });
  if (!res.ok) {
    const { detail } = await res.json().catch(() => ({}));
    throw new Error(typeof detail === "string" ? detail : `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Silkscreen&family=VT323&display=swap');
*{box-sizing:border-box}
body{margin:0;background:#12141c;color:#d8dee9;font:20px/1.35 VT323,monospace}
h1,h2{font-family:Silkscreen,monospace;font-weight:400;margin:0}
h1{font-size:24px}h2{font-size:18px}
header,nav,.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
header{justify-content:space-between;padding:14px 24px;border-bottom:4px solid #2b3042}
main{max-width:1100px;margin:auto;padding:24px}
.studio{display:grid;grid-template-columns:1fr 300px;gap:24px}
@media(max-width:760px){.studio{grid-template-columns:1fr}}
.box{background:#1b1e2a;border:4px solid #2b3042;padding:16px;display:flex;flex-direction:column;gap:12px;margin-bottom:20px}
img{max-width:100%;image-rendering:pixelated}
input,button,textarea{font:inherit;color:inherit;background:#12141c;border:3px solid #444b63;padding:6px 10px}
button{cursor:pointer}button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:3px solid #fff}
.go{background:#e5383b;border-color:#ff8587;color:#fff;font-family:Silkscreen;box-shadow:4px 4px 0 #7a1114}
.avatar{width:64px;height:64px;object-fit:cover;border:3px solid #444b63}
.slides{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:8px}
.slides img{flex:0 0 100%;scroll-snap-align:start;object-fit:contain;max-height:70vh}
.dim{color:#8b94ad}.error{color:#ff8587}
`;

export default function App() {
  const [me, setMe] = useState(null);
  const [view, setView] = useState({ name: location.hash ? "post" : "feed" });
  const [tray, setTray] = useState([]); // pictures waiting to be posted
  const [error, setError] = useState("");
  const run = async (fn) => {
    setError("");
    try { await fn(); } catch (e) { setError(e.message); }
  };

  useEffect(() => {
    if (localStorage.getItem("token")) run(async () => setMe(await api("/users/me")));
  }, []);

  const go = (name, username) => { setError(""); history.replaceState(null, "", " "); setView({ name, username }); };
  const shared = { me, run, go };

  return (
    <>
      <style>{css}</style>
      <header>
        <h1>ASCIIfy</h1>
        <nav>
          <button onClick={() => go("feed")}>Feed</button>
          <button onClick={() => go("studio")}>Create</button>
          {me ? (
            <>
              <button onClick={() => go("profile", me.username)}>{me.username}</button>
              <button onClick={() => { localStorage.removeItem("token"); setMe(null); go("feed"); }}>Log out</button>
            </>
          ) : <button onClick={() => go("login")}>Log in</button>}
        </nav>
      </header>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {view.name === "login" && <Login {...shared} setMe={setMe} />}
        {view.name === "studio" && (me ? <Studio {...shared} tray={tray} setTray={setTray} /> : <Login {...shared} setMe={setMe} />)}
        {view.name === "feed" && <Feed {...shared} path="/posts" />}
        {view.name === "post" && <SinglePost {...shared} />}
        {view.name === "profile" && <Profile key={view.username} {...shared} setMe={setMe} username={view.username} />}
      </main>
    </>
  );
}

function Login({ run, go, setMe }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const enter = (kind) => run(async () => {
    const { token } = await api(`/auth/${kind}`, { method: "POST", json: { username, password } });
    localStorage.setItem("token", token);
    setMe(await api("/users/me"));
    go("studio");
  });
  return (
    <div className="box">
      <h2>Log in or register</h2>
      <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
      <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <div className="row">
        <button className="go" onClick={() => enter("login")}>Log in</button>
        <button onClick={() => enter("register")}>Register</button>
      </div>
    </div>
  );
}

function Studio({ run, go, tray, setTray }) {
  const [file, setFile] = useState(null);
  const [s, setS] = useState({ block_size: 8, black_point: 40, fg: "#ffffff", bg: "#000000", invert: false });
  const [result, setResult] = useState(null);
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setS({ ...s, [key]: value });

  const convert = async () => {
    setBusy(true);
    await run(async () => {
      const form = new FormData();
      form.append("file", file);
      Object.entries(s).forEach(([k, v]) => form.append(k, v));
      setResult(await api("/convert", { method: "POST", form }));
    });
    setBusy(false);
  };

  const publish = () => run(async () => {
    await api("/posts", { method: "POST", json: {
      artwork_ids: tray.map((a) => a.id), caption,
      tags: tags.split(/[\s,#]+/).filter(Boolean),
    } });
    setTray([]);
    go("feed");
  });

  const slider = (key, label, min, max) => (
    <label>{label}: {s[key]}<br />
      <input type="range" min={min} max={max} value={s[key]} onChange={(e) => set(key, Number(e.target.value))} />
    </label>
  );

  return (
    <div className="studio">
      <section>
        <div className="box">
          {result ? <img src={result.png_url} alt="Your ASCII picture" /> : <p className="dim">&gt; Choose a picture, then press ASCIIfy_</p>}
          {result && (
            <div className="row">
              <button onClick={() => run(() => download(result))}>Download</button>
              <button disabled={tray.length >= 10 || tray.some((a) => a.id === result.id)} onClick={() => setTray([...tray, result])}>Add to post</button>
            </div>
          )}
        </div>
        {tray.length > 0 && (
          <div className="box">
            <h2>New post: {tray.length} of 10</h2>
            <div className="row">
              {tray.map((a) => (
                <button key={a.id} title="Remove" onClick={() => setTray(tray.filter((x) => x.id !== a.id))}>
                  <img className="avatar" src={a.png_url} alt="Remove from post" />
                </button>
              ))}
            </div>
            <textarea placeholder="Caption (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} />
            <input placeholder="Tags, for example: portrait art" value={tags} onChange={(e) => setTags(e.target.value)} />
            <button className="go" onClick={publish}>Post</button>
          </div>
        )}
      </section>
      <aside className="box">
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files[0])} />
        {slider("block_size", "Block size", 2, 32)}
        {slider("black_point", "Black point", 0, 200)}
        <label>Text colour <input type="color" value={s.fg} onChange={(e) => set("fg", e.target.value)} /></label>
        <label>Background <input type="color" value={s.bg} onChange={(e) => set("bg", e.target.value)} /></label>
        <label><input type="checkbox" checked={s.invert} onChange={(e) => set("invert", e.target.checked)} /> Invert brightness</label>
        <button className="go" disabled={!file || busy} onClick={convert}>{busy ? "Working..." : "ASCIIfy"}</button>
      </aside>
    </div>
  );
}

async function download(image) {
  const res = await fetch(image.png_url);
  if (!res.ok) throw new Error("Download failed");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await res.blob());
  link.download = `ascii-${image.id}.png`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function Feed({ path, ...shared }) {
  const [posts, setPosts] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = (after) => shared.run(async () => {
    const page = await api(after ? `${path}?cursor=${encodeURIComponent(after)}` : path);
    setPosts((old) => (after ? [...old, ...page.items] : page.items));
    setCursor(page.next_cursor);
  }).then(() => setLoading(false));
  useEffect(() => { load(); }, [path]);

  return (
    <>
      {!loading && !posts.length && <p className="dim">No posts yet. Create a picture to start.</p>}
      {posts.map((p) => <Post key={p.id} initial={p} {...shared} onDelete={() => setPosts((old) => old.filter((x) => x.id !== p.id))} />)}
      {cursor && <button onClick={() => load(cursor)}>Load more</button>}
    </>
  );
}

function SinglePost(shared) {
  const [post, setPost] = useState(null);
  useEffect(() => { shared.run(async () => setPost(await api(`/posts/${location.hash.slice(1)}`))); }, []);
  return post && <Post initial={post} {...shared} onDelete={() => shared.go("feed")} />;
}

function Post({ initial, me, run, go, onDelete }) {
  const [post, setPost] = useState(initial);
  const [comments, setComments] = useState(null);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const path = `/posts/${post.id}`;

  const like = () => me ? run(async () => {
    const state = await api(`${path}/like`, { method: post.liked ? "DELETE" : "PUT" });
    setPost({ ...post, ...state });
  }) : go("login");
  const toggle = () => comments ? setComments(null) : run(async () => setComments(await api(`${path}/comments`)));
  const send = () => run(async () => {
    const added = await api(`${path}/comments`, { method: "POST", json: { text } });
    setComments([...comments, added]);
    setPost({ ...post, comment_count: post.comment_count + 1 });
    setText("");
  });
  const share = () => run(async () => {
    await navigator.clipboard.writeText(`${location.origin}/#${post.id}`);
    setCopied(true);
  });

  return (
    <article className="box">
      <button onClick={() => go("profile", post.author.username)}>{post.author.username}</button>
      <div className="slides">{post.images.map((i) => <img key={i.id} src={i.png_url} alt={post.caption || "ASCII picture"} />)}</div>
      {post.images.length > 1 && <span className="dim">Swipe for {post.images.length} pictures</span>}
      {post.caption && <span>{post.caption}</span>}
      <span className="dim">{post.tags.map((t) => `#${t}`).join(" ")}</span>
      <div className="row">
        <button aria-pressed={post.liked} onClick={like}>{post.liked ? "Liked" : "Like"} ({post.likes})</button>
        <button onClick={toggle}>Comments ({post.comment_count})</button>
        <button onClick={() => run(async () => { for (const i of post.images) await download(i); })}>Download</button>
        <button onClick={share}>{copied ? "Link copied" : "Share"}</button>
        {me?.username === post.author.username && (
          <button onClick={() => run(async () => { await api(path, { method: "DELETE" }); onDelete(); })}>Delete</button>
        )}
      </div>
      {comments?.map((c) => <span key={c.id}><b>{c.author.username}:</b> {c.text}</span>)}
      {comments && me && (
        <div className="row">
          <input placeholder="Write a comment" value={text} onChange={(e) => setText(e.target.value)} />
          <button disabled={!text.trim()} onClick={send}>Send</button>
        </div>
      )}
    </article>
  );
}

function Profile({ username, setMe, ...shared }) {
  const { me, run } = shared;
  const [user, setUser] = useState(null);
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState(null);
  useEffect(() => {
    run(async () => {
      const u = await api(`/users/${username}`);
      setUser(u);
      setBio(u.bio);
    });
  }, []);
  const save = () => run(async () => {
    const form = new FormData();
    form.append("bio", bio);
    if (avatar) form.append("avatar", avatar);
    const u = await api("/users/me", { method: "PATCH", form });
    setUser(u);
    setMe(u);
  });
  if (!user) return null;
  return (
    <>
      <div className="box">
        <div className="row">
          {user.avatar_url && <img className="avatar" src={user.avatar_url} alt="" />}
          <h2>{user.username}</h2>
        </div>
        {me?.username === username ? (
          <>
            <textarea placeholder="Bio" value={bio} onChange={(e) => setBio(e.target.value)} />
            <input type="file" accept="image/png,image/jpeg" onChange={(e) => setAvatar(e.target.files[0])} />
            <button onClick={save}>Save profile</button>
          </>
        ) : <span>{user.bio}</span>}
      </div>
      <Feed path={`/users/${username}/posts`} {...shared} />
    </>
  );
}
