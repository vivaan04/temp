// app.js - gallery + player logic (final)
(function(){
  function uidFromUrl(urlOrId){
    if(!urlOrId) return '';
    const s = urlOrId.trim();
    // common youtube patterns (youtu.be, /watch?v=, /embed/, etc.)
    const match = s.match(/(?:https?:\/\/)?(?:www\.)?(?:m\.)?(?:youtube\.com\/watch\?v=|youtube\.com\/embed\/|youtu\.be\/|youtube\.com\/v\/|watch\?v=)([0-9A-Za-z_-]{11})/) ||
                  s.match(/([0-9A-Za-z_-]{11})$/);
    if(match) return match[1];
    return '';
  }

  function getVideos(){ try{ return JSON.parse(localStorage.getItem('motivate_videos') || '[]'); } catch(e) { return []; } }
  function saveVideos(arr){ localStorage.setItem('motivate_videos', JSON.stringify(arr)); }

  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g, function(s){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[s];
    });
  }

  window.Motivate = { uidFromUrl, getVideos, saveVideos };

  document.addEventListener('DOMContentLoaded', function(){
    // header user & logout
    const user = localStorage.getItem('motivate_user');
    const badge = document.getElementById('userBadge');
    if(badge) badge.textContent = user ? `Signed in as ${user}` : '';
    const logout = document.getElementById('logoutBtn');
    if(logout) logout.addEventListener('click', ()=>{ localStorage.removeItem('motivate_user'); location.href='login.html'; });

    // GALLERY
    if(document.getElementById('gallery')){
      const gallery = document.getElementById('gallery');
      const form = document.getElementById('uploadForm');
      const search = document.getElementById('searchBox');
      const clearAll = document.getElementById('clearAll');

      function render(filter=''){
        gallery.innerHTML = '';
        const items = getVideos().filter(v => v.title.toLowerCase().includes(filter.toLowerCase()));
        if(items.length === 0){
          gallery.innerHTML = '<p class="muted">No videos yet — add one above to get started.</p>';
          return;
        }
        items.forEach(v => {
          const card = document.createElement('div');
          card.className = 'video-card';
          card.innerHTML = `
            <img class="thumb" src="${v.thumb}" alt="thumb" />
            <div class="vmeta"><h4 class="vtitle">${escapeHtml(v.title)}</h4><div class="vsubtitle">ID: ${v.id}</div></div>
          `;
          card.addEventListener('click', () => location.href = `player.html?v=${v.id}`);
          gallery.appendChild(card);
        });
      }

      if(clearAll) clearAll.addEventListener('click', () => {
        if(confirm('Clear all saved videos?')){
          localStorage.removeItem('motivate_videos');
          render('');
        }
      });

      form.addEventListener('submit', function(e){
        e.preventDefault();
        const title = (document.getElementById('videoTitle').value || '').trim() || 'Untitled';
        const url = (document.getElementById('videoUrl').value || '').trim();
        const id = uidFromUrl(url);
        if(!id){ alert('Please provide a valid YouTube URL or 11-character ID.'); return; }
        const thumb = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
        const arr = getVideos();
        arr.unshift({ id, title, thumb, added: Date.now() });
        saveVideos(arr);
        form.reset();
        render(search.value || '');
      });

      if(search) search.addEventListener('input', e => render(e.target.value));
      render('');
    }

    // PLAYER
    if(document.getElementById('ytFrame')){
      const params = new URLSearchParams(location.search);
      const vid = params.get('v');
      const iframe = document.getElementById('ytFrame');
      const titleEl = document.getElementById('playerTitle');
      const meta = document.getElementById('metaArea');
      const fallback = document.getElementById('fallback');
      const openYT = document.getElementById('openYT');
      const fallbackDetail = document.getElementById('fallbackDetail');
      const dbgTop = document.getElementById('dbgTop');

      function showFallback(msg){
        if(!fallback) return;
        fallback.style.display = 'flex';
        if(fallbackDetail){
          fallbackDetail.style.display = msg ? 'block' : 'none';
          fallbackDetail.textContent = msg || '';
        }
      }

      if(!vid){
        if(meta) meta.innerHTML = '<p class="muted">No video selected. Return to gallery.</p>';
        if(iframe) iframe.style.display = 'none';
        showFallback('No video id provided.');
        return;
      }

      // build embed URL with origin param
      const origin = location.origin || (location.protocol + '//' + location.hostname + (location.port ? ':'+location.port : ''));
      const embed = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}?rel=0&autoplay=0&modestbranding=1&playsinline=1&origin=${encodeURIComponent(origin)}`;

      // set iframe
      iframe.src = embed;
      iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      iframe.setAttribute('allowfullscreen', '');

      // show debug embed url on page (helps troubleshooting)
      if(dbgTop){
        dbgTop.style.display = 'block';
        dbgTop.innerHTML = `<strong>Embed URL:</strong> <span style="color:var(--muted)">${embed}</span>`;
      }
      console.log('YouTube embed URL:', embed);

      // Set open-on-youtube button
      if(openYT){
        openYT.addEventListener('click', () => {
          window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`, '_blank', 'noopener');
        });
      }

      // show meta
      const found = getVideos().find(x => x.id === vid);
      if(titleEl) titleEl.textContent = found ? found.title : 'Motivation Video';
      if(meta) meta.innerHTML = found ? `<p class="muted">Added on ${new Date(found.added).toLocaleString()}</p>` : '';

      // Try to detect whether iframe actually loads — show friendly fallback if not
      let loaded = false;
      const loadTimeout = 6500;
      const onLoad = () => { loaded = true; if(fallback) fallback.style.display = 'none'; };
      iframe.addEventListener('load', onLoad);

      setTimeout(() => {
        if(!loaded) showFallback('Video may not be embeddable or embedding is blocked by the video owner. Open on YouTube to watch.');
      }, loadTimeout);

      // best-effort postMessage watch (optional)
      window.addEventListener('message', function(evt){
        try{
          if(!evt.origin.includes('youtube') && !evt.origin.includes('googlevideo')) return;
        } catch(e){ return; }
        const msg = String(evt.data || '').toLowerCase();
        if(msg.includes('error') || msg.includes('unavailable')) showFallback('Player reports an error. Open on YouTube to view.');
      });
    }

  }); // DOMContentLoaded
})(); // IIFE
