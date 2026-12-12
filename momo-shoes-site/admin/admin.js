const $ = selector => document.querySelector(selector);
const loginView = $('#login-view');
const dashboardView = $('#dashboard-view');
const productDialog = $('#product-dialog');
const deleteDialog = $('#delete-dialog');
const productForm = $('#product-form');
const imageFileInput = productForm.elements.imageFile;
const imagePreview = $('#image-preview');
let previewUrl = null;
let products = [];
let deleteId = null;

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Une erreur est survenue.');
  return payload;
}
function showLogin(message = '') {
  dashboardView.hidden = true;
  loginView.hidden = false;
  $('#login-message').textContent = message;
}
function showDashboard() {
  loginView.hidden = true;
  dashboardView.hidden = false;
}
function money(value) { return `${Number(value).toLocaleString('fr-FR')} FCFA`; }
function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function render() {
  const query = $('#search').value.trim().toLocaleLowerCase('fr');
  const filtered = products.filter(p => `${p.n} ${p.b} ${p.cat}`.toLocaleLowerCase('fr').includes(query));
  $('#total-count').textContent = products.length;
  $('#published-count').textContent = products.filter(p => p.published).length;
  $('#draft-count').textContent = products.filter(p => !p.published).length;
  const body = $('#products');
  body.replaceChildren();
  $('#empty').hidden = filtered.length > 0;
  for (const product of filtered) {
    const row = document.createElement('tr');
    const info = make('td');
    const productCell = make('div', 'product-cell');
    const image = product.imageUploaded ? `/api/admin/products/${product.id}/image` : product.img;
    if (image) {
      const img = make('img');
      img.src = /^https:\/\//i.test(image) ? image : `/${image.replace(/^\/+/, "")}`;
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = () => { img.replaceWith(make('span', 'placeholder')); };
      productCell.append(img);
    } else productCell.append(make('span', 'placeholder'));
    const nameWrap = make('div');
    nameWrap.append(make('div', 'product-name', product.n), make('div', 'product-brand', product.b));
    productCell.append(nameWrap);
    info.append(productCell);
    const category = make('td', 'category', product.cat);
    const price = make('td', 'price', money(product.p));
    const status = make('td');
    status.append(make('span', `badge ${product.published ? 'live' : 'draft'}`, product.published ? 'En ligne' : 'Brouillon'));
    const actions = make('td');
    const actionWrap = make('div', 'actions');
    const edit = make('button', 'icon-button', 'Modifier');
    edit.type = 'button'; edit.dataset.action = 'edit'; edit.dataset.id = product.id;
    const publish = make('button', 'icon-button', product.published ? 'Masquer' : 'Publier');
    publish.type = 'button'; publish.dataset.action = 'toggle'; publish.dataset.id = product.id;
    const remove = make('button', 'icon-button remove', 'Supprimer');
    remove.type = 'button'; remove.dataset.action = 'delete'; remove.dataset.id = product.id;
    actionWrap.append(edit, publish, remove);
    actions.append(actionWrap);
    row.append(info, category, price, status, actions);
    body.append(row);
  }
}
async function loadProducts() {
  const data = await api('/api/admin/products');
  products = data.products;
  render();
}
function openForm(product) {
  productForm.reset();
  productForm.elements.id.value = product?.id || '';
  productForm.elements.n.value = product?.n || '';
  productForm.elements.b.value = product?.b || '';
  productForm.elements.p.value = product?.p || '';
  productForm.elements.s.value = product?.s?.join(', ') || '';
  productForm.elements.c.value = product?.c || '';
  productForm.elements.cat.value = product?.cat || '';
  productForm.elements.img.value = product?.imageUploaded ? '' : (product?.img || '');
  imageFileInput.value = '';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  imagePreview.hidden = !product;
  imagePreview.src = product ? (product.imageUploaded ? '/api/admin/products/' + product.id + '/image' : (/^https:\/\/\//i.test(product.img) ? product.img : '/' + product.img.replace(/^\/+/, ''))) : '';
  productForm.elements.d.value = product?.d || '';
  productForm.elements.published.checked = product?.published ?? true;
  $('#form-title').textContent = product ? 'Modifier l’annonce' : 'Nouvelle annonce';
  $('#form-message').textContent = '';
  productDialog.showModal();
}
function formProduct() {
  const form = new FormData(productForm);
  const sizes = String(form.get('s')).split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!sizes.length || sizes.some(size => !Number.isInteger(size))) throw new Error('Saisissez les pointures sous la forme 38, 39, 40.');
  const existing = products.find(item => item.id === Number(productForm.elements.id.value));
  const imageUrl = String(form.get('img')).trim() || (imageFileInput.files[0] ? 'images/produit-1.webp' : (existing?.img || ''));
  if (!imageUrl) throw new Error('Ajoutez une adresse d’image ou choisissez une photo à importer.');
  return {
    n: String(form.get('n')).trim(), b: String(form.get('b')).trim(), p: Number(form.get('p')),
    s: [...new Set(sizes)], c: String(form.get('c')).trim(), cat: String(form.get('cat')).trim(),
    img: imageUrl, d: String(form.get('d')).trim(), published: productForm.elements.published.checked
  };
}

imageFileInput.addEventListener('change', () => {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  const file = imageFileInput.files[0];
  if (!file) { imagePreview.hidden = true; return; }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
    imageFileInput.value = '';
    imagePreview.hidden = true;
    $('#form-message').textContent = 'Choisissez une image JPEG, PNG ou WebP de 3 Mo maximum.';
    return;
  }
  previewUrl = URL.createObjectURL(file);
  imagePreview.src = previewUrl;
  imagePreview.hidden = false;
  $('#form-message').textContent = '';
});
async function imageAsBase64(file) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Lecture de la photo impossible.'));
    reader.readAsDataURL(file);
  });
  return String(dataUrl).split(',')[1];
}

$('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  $('#login-message').textContent = '';
  try {
    await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#password').value }) });
    $('#password').value = '';
    showDashboard();
    await loadProducts();
  } catch (error) { $('#login-message').textContent = error.message; }
  finally { button.disabled = false; }
});
$('#logout').addEventListener('click', async () => {
  try { await api('/api/admin/logout', { method: 'POST', body: '{}' }); } catch {}
  products = [];
  showLogin();
});
$('#new-product').addEventListener('click', () => openForm());
$('#close-dialog').addEventListener('click', () => productDialog.close());
$('#cancel-dialog').addEventListener('click', () => productDialog.close());
$('#search').addEventListener('input', render);
$('#products').addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const product = products.find(item => item.id === Number(button.dataset.id));
  if (!product) return;
  if (button.dataset.action === 'edit') return openForm(product);
  if (button.dataset.action === 'delete') {
    deleteId = product.id;
    deleteDialog.showModal();
    return;
  }
  if (button.dataset.action === 'toggle') {
    button.disabled = true;
    try {
      const result = await api(`/api/admin/products/${product.id}`, { method: 'PUT', body: JSON.stringify({ ...product, published: !product.published }) });
      products = products.map(item => item.id === product.id ? result.product : item);
      render();
      $('#page-message').textContent = product.published ? 'Annonce masquée de la boutique.' : 'Annonce publiée dans la boutique.';
    } catch (error) { $('#page-message').textContent = error.message; button.disabled = false; }
  }
});
productForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = productForm.querySelector('button[type="submit"]');
  button.disabled = true;
  $('#form-message').textContent = '';
  try {
    const product = formProduct();
    const imageFile = imageFileInput.files[0];
    const id = productForm.elements.id.value;
    const result = await api(id ? `/api/admin/products/${id}` : '/api/admin/products', { method: id ? 'PUT' : 'POST', body: JSON.stringify(product) });
    let saved = result.product;
    if (imageFile) {
      try {
        saved = (await api(`/api/admin/products/${saved.id}/image`, {
          method: 'PUT', body: JSON.stringify({ mime: imageFile.type, data: await imageAsBase64(imageFile) })
        })).product;
      } catch (uploadError) {
        if (id) products = products.map(item => item.id === Number(id) ? saved : item);
        else products.unshift(saved);
        render();
        productDialog.close();
        $('#page-message').textContent = `Annonce enregistrée, mais la photo n’a pas été envoyée : ${uploadError.message}`;
        return;
      }
    }
    if (id) products = products.map(item => item.id === Number(id) ? saved : item);
    else products.unshift(saved);
    render();
    productDialog.close();
    $('#page-message').textContent = id ? 'Annonce mise à jour.' : 'Nouvelle annonce créée.';
  } catch (error) { $('#form-message').textContent = error.message; }
  finally { button.disabled = false; }
});
deleteDialog.addEventListener('close', async () => {
  if (deleteDialog.returnValue !== 'confirm' || !deleteId) return;
  try {
    await api(`/api/admin/products/${deleteId}`, { method: 'DELETE', body: '{}' });
    products = products.filter(item => item.id !== deleteId);
    render();
    $('#page-message').textContent = 'Annonce supprimée.';
  } catch (error) { $('#page-message').textContent = error.message; }
  finally { deleteId = null; }
});

api('/api/admin/session').then(async data => {
  if (!data.authenticated) return showLogin();
  showDashboard();
  try { await loadProducts(); }
  catch (error) { showLogin(error.message); }
}).catch(() => showLogin('Le serveur est momentanément indisponible.'));
