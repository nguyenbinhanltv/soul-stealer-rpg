/** To look at a film on a web page moment by moment: run this in the built-in browser on the page that plays it, then take a screenshot.
 *   await grid(110.7, 1 / 15, 30, 6, [0, 0.05, 0.7, 0.8])
 * lays 30 moments, a fifteenth of a second apart from 110.7 s on, in rows of 6 over the page, each cut to the part [x, y, width, height]
 * of the picture. Nothing is saved. First let an advertisement end, and stay near what has been loaded, or the same moment comes again. */
window.grid = async (from, step, count, across, [x, y, w, h] = [0, 0, 1, 1]) => {
  const video = document.querySelector('video');
  video.muted = true;
  video.pause();
  const sheet = document.getElementById('grid') ?? document.documentElement.appendChild(Object.assign(document.createElement('canvas'), { id: 'grid' }));
  Object.assign(sheet.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999, width: '100vw' });
  const W = Math.floor(1600 / across), H = Math.round((W * video.videoHeight * h) / (video.videoWidth * w)), began = performance.now();
  Object.assign(sheet, { width: W * across, height: H * Math.ceil(count / across) });
  const q = Object.assign(sheet.getContext('2d'), { lineWidth: 4 });
  let done = 0;
  // The browser tool gives a script 45 seconds.
  for (; done < count && performance.now() - began < 38000; done++) {
    const at = from + done * step, left = (done % across) * W, top = Math.floor(done / across) * H;
    await new Promise((go) => {
      const late = setTimeout(go, 2500);
      video.addEventListener('seeked', () => { clearTimeout(late); go(); }, { once: true });
      video.currentTime = at;
    });
    await new Promise((go) => setTimeout(go, 40));
    q.drawImage(video, video.videoWidth * x, video.videoHeight * y, video.videoWidth * w, video.videoHeight * h, left, top, W, H);
    q.font = 'bold 18px sans-serif';
    q.strokeStyle = '#000';
    q.fillStyle = '#ff0';
    q.strokeText(at.toFixed(2), left + 6, top + 20);
    q.fillText(at.toFixed(2), left + 6, top + 20);
  }
  return { done, height: video.videoHeight, lasts: video.duration };
};
