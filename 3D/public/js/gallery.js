// Erdvės puslapio galerija
const galleryImage = document.getElementById('gallery-image');
const galleryLink = document.getElementById('gallery-link');
const galleryCounter = document.getElementById('gallery-counter');
const thumbs = document.querySelectorAll('.gallery-thumb');
const venuePath = window.location.pathname; 

let current = 0; 

function showPhoto(index) {

  if (index < 0) {
    index = thumbs.length - 1;
  }
  if (index >= thumbs.length) {
    index = 0;
  }
  current = index;

  galleryImage.src = thumbs[index].dataset.src;
  galleryImage.alt = thumbs[index].dataset.alt;
  galleryLink.href = venuePath + '/photos/' + (index + 1);
  galleryCounter.textContent = (index + 1) + ' / ' + thumbs.length;

  thumbs.forEach((thumb) => thumb.classList.remove('is-active'));
  thumbs[index].classList.add('is-active');
}

if (thumbs.length > 0) {
  document.getElementById('gallery-prev').addEventListener('click', () => showPhoto(current - 1));
  document.getElementById('gallery-next').addEventListener('click', () => showPhoto(current + 1));

  thumbs.forEach((thumb, index) => {
    thumb.addEventListener('click', () => showPhoto(index));
  });

  showPhoto(0);
}
