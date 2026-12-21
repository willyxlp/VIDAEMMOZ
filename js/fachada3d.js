/* Fachada 3D giratória na ficha da casa: qualquer <canvas data-fachada="N"> (N = escalão 1..5) que apareça no ecrã ganha o modelo
   modelos/escalao_N.glb a rodar devagar (arrastar roda à mão). Para sozinho quando o canvas sai do ecrã. */
import * as T from './vendor/three/three.min.js';
import { fachadaEscalao } from './glb.js?v=c0343f0';

function montar(cv) {
  cv.dataset.ok = '1';
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { cv.style.display = 'none'; return; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const cena = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 200);
  cena.add(new T.HemisphereLight(0xffffff, 0xb9a98a, 1.5));
  const sol = new T.DirectionalLight(0xfff2dd, 2.2); sol.position.set(8, 14, 10); cena.add(sol); cena.add(new T.AmbientLight(0xffffff, 0.9));   // sem sombras (o mapa de sombras por defeito pintava fachadas inteiras de preto)
  const pivo = new T.Group(); cena.add(pivo);
  let ang = -0.6, arrasta = false, ultX = 0, parar = false, ok = false;
  cv.addEventListener('pointerdown', e => { arrasta = true; ultX = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch (_) { } });
  cv.addEventListener('pointerup', () => { arrasta = false; });
  cv.addEventListener('pointermove', e => { if (arrasta) { ang += (e.clientX - ultX) * 0.012; ultX = e.clientX; } });
  fachadaEscalao(T, +cv.dataset.fachada || 1).then(g => {
    const caixa = new T.Box3().setFromObject(g), c = caixa.getCenter(new T.Vector3()), tam = caixa.getSize(new T.Vector3());
    g.position.set(-c.x, -caixa.min.y, -c.z);
    // sem mapa de ambiente os materiais metálicos ficam PRETOS (era a silhueta preta da ficha da casa): tira-se o metal
    g.traverse(m => { if (m.isMesh) { m.geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry; m.geometry.computeVertexNormals(); } });   // as normais do ficheiro vinham más (fachada preta): recalculam-se, arestas vivas
    g.traverse(m => { if (m.isMesh) for (const mt of [].concat(m.material)) if (mt && mt.metalness > 0.1) { mt.metalness = 0.1; mt.needsUpdate = true; } });
    // cores escolhidas pelo dono (data-fc = fachada, data-tc = telhado): pintam as malhas das paredes e do telhado (materiais clonados, são partilhados com outras casas)
    // (os nomes vêm dos materiais do .glb: paredes = Bloco/Reboco…, telhado = Zinco/Telha/Cobertura…)
    const pinta = (re, hex) => { if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return; const nova = mt => { if (!re.test(mt.name)) return mt; const k = mt.clone(); k.color.set(hex); return k; };
      g.traverse(m => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(nova) : nova(m.material); }); };
    pinta(/^(Bloco|Reboco)/, cv.dataset.fc); pinta(/^(Zinco|Telha|Cobertura)/, cv.dataset.tc);
    pivo.add(g);
    const r = Math.max(tam.x, tam.z) * 0.5 + tam.y * 0.3;
    cam.position.set(0, tam.y * 0.9 + r * 0.55, r * 2.9 + 3); cam.lookAt(0, tam.y * 0.38, 0);
    ok = true;
  }).catch(() => { cv.style.display = 'none'; });
  function volta() {
    if (parar) return;
    if (!cv.isConnected) { parar = true; renderer.dispose(); return; }
    const w = cv.clientWidth, h = cv.clientHeight;
    if (w && h && (cv.width !== Math.round(w * renderer.getPixelRatio()) || cv.height !== Math.round(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (ok) { if (!arrasta) ang += 0.005; pivo.rotation.y = ang; renderer.render(cena, cam); }
    requestAnimationFrame(volta);
  }
  requestAnimationFrame(volta);
}
function varre() { document.querySelectorAll('canvas[data-fachada]:not([data-ok])').forEach(montar); }
new MutationObserver(varre).observe(document.body || document.documentElement, { childList: true, subtree: true });
varre();
