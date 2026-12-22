// © GEOSPACE-SOLUTIONS S.A.S. Los datos están cifrados; solo se abren con el código personal.
const SAL = "geospace-certificados-v1", ITERACIONES = 200000;
const $ = id => document.getElementById(id);
const bytes = t => new TextEncoder().encode(t);

async function abrirCodigo(codigo) {
  const base = await crypto.subtle.importKey("raw", bytes(codigo), "PBKDF2", false, ["deriveBits"]);
  const d = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(SAL), iterations: ITERACIONES }, base, 384));
  const clave = await crypto.subtle.importKey("raw", d.slice(0, 32), "AES-GCM", false, ["decrypt"]);
  return { clave, id: [...d.slice(32)].map(b => b.toString(16).padStart(2, "0")).join("") };
}

async function leer(archivo, clave) {
  const r = await fetch("./datos/" + archivo, { cache: "no-cache" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("HTTP " + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, clave, b.slice(12));
}

function crear(tag, texto, clase) {
  const e = document.createElement(tag);
  e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}

function descargar(datos, nombre) {
  const url = URL.createObjectURL(new Blob([datos], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function mostrar(lista, clave) {
  const zona = $("resultado");
  zona.replaceChildren(crear("p", lista[0].nombre, "persona"));
  for (const c of lista) {
    const caja = crear("div", "", "curso");
    const boton = crear("button", "Descargar certificado");
    const aviso = crear("p", "", "error");
    boton.type = "button";
    boton.setAttribute("aria-label", "Descargar certificado de " + c.curso);
    boton.onclick = async () => {
      boton.disabled = true;
      aviso.textContent = "";
      try {
        const pdf = await leer(c.archivo, clave);
        if (!pdf) throw new Error("no existe");
        descargar(pdf, c.pdf);
      } catch {
        aviso.textContent = "No se pudo descargar. Inténtalo de nuevo.";
      }
      boton.disabled = false;
    };
    caja.append(crear("h2", c.curso), crear("p", c.detalle), boton, aviso);
    zona.append(caja);
  }
}

$("formulario").addEventListener("submit", async e => {
  e.preventDefault();
  const boton = $("buscar"), zona = $("resultado");
  const codigo = $("codigo").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  boton.disabled = true;
  boton.textContent = "Buscando...";
  zona.replaceChildren();
  try {
    const { clave, id } = await abrirCodigo(codigo);
    const datos = await leer(id + ".bin", clave);
    if (datos) mostrar(JSON.parse(new TextDecoder().decode(datos)), clave);
    else zona.append(crear("p", "No encontramos certificados con ese código. Revisa que esté completo.", "error"));
  } catch {
    zona.append(crear("p", "No se pudo consultar. Revisa tu conexión e inténtalo de nuevo.", "error"));
  }
  boton.disabled = false;
  boton.textContent = "Buscar certificados";
});
