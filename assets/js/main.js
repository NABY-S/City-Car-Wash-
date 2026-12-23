(function () {
  "use strict";
  var nav = document.getElementById("nav"), burger = document.getElementById("burger");
  function solid() { nav.classList.toggle("solid", window.scrollY > 30); }
  solid(); window.addEventListener("scroll", solid, { passive: true });
  burger.addEventListener("click", function () { burger.setAttribute("aria-expanded", nav.classList.toggle("open")); });
  document.getElementById("links").addEventListener("click", function (e) { if (e.target.closest("a")) { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); } });
  document.getElementById("yr").textContent = new Date().getFullYear();
  var hero = document.querySelector(".hero video"), wide = window.matchMedia("(min-aspect-ratio: 1/1)");
  function pick() {
    hero.src = "assets/video/" + (wide.matches ? "hero-wide.mp4" : "hero.mp4");
    if (hero.autoplay) hero.play().catch(function (error) {
      if (error.name !== "AbortError") console.warn("Hero video could not autoplay:", error);
    });
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) hero.removeAttribute("autoplay");
  pick(); if (wide.addEventListener) wide.addEventListener("change", pick);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) document.querySelectorAll("video").forEach(function (v) { v.removeAttribute("autoplay"); v.pause(); });

  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* reveal on scroll */
  if (!still && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js");
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { threshold: 0.08 });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  }

  /* parallax */
  var band = document.querySelector(".band"), par = document.querySelector(".par"), waiting = false;
  function parallax() {
    waiting = false;
    if (window.scrollY < window.innerHeight) hero.style.transform = "translateY(" + window.scrollY * 0.3 + "px)";
    var r = band.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) par.style.transform = "translateY(" + ((r.top + r.height / 2 - window.innerHeight / 2) * -0.18) + "px)";
  }
  if (!still) { window.addEventListener("scroll", function () { if (!waiting) { waiting = true; requestAnimationFrame(parallax); } }, { passive: true }); parallax(); }

  /* slider */
  var slider = document.querySelector(".slider"), track = slider.querySelector(".track"), slides = track.children, dots = slider.querySelector(".dots"), paused = false, index = 0;
  function last() { var step = slides[1].offsetLeft - slides[0].offsetLeft; return Math.max(0, Math.round((track.scrollWidth - track.clientWidth) / step)); }
  function go(i) { var n = last(); index = i > n ? 0 : i < 0 ? n : i; track.scrollTo({ left: slides[index].offsetLeft - slides[0].offsetLeft, behavior: still ? "auto" : "smooth" }); }
  function mark() { [].forEach.call(dots.children, function (d, i) { d.setAttribute("aria-current", i === index); }); }
  function build() { dots.innerHTML = ""; for (var i = 0; i <= last(); i++) { var d = document.createElement("button"); d.type = "button"; d.setAttribute("aria-label", "Show slide " + (i + 1)); d.onclick = go.bind(null, i); dots.appendChild(d); } index = Math.min(index, last()); mark(); }
  slider.querySelectorAll(".arrow").forEach(function (b) { b.onclick = function () { go(index + Number(b.dataset.dir)); }; });
  track.addEventListener("scroll", function () { var step = slides[1].offsetLeft - slides[0].offsetLeft; index = Math.round(track.scrollLeft / step); mark(); }, { passive: true });
  ["mouseenter", "focusin", "touchstart"].forEach(function (e) { slider.addEventListener(e, function () { paused = true; }, { passive: true }); });
  ["mouseleave", "focusout", "touchend"].forEach(function (e) { slider.addEventListener(e, function () { paused = false; }, { passive: true }); });
  window.addEventListener("resize", build); build();
  if (!still) setInterval(function () { if (!paused && !document.hidden) go(index + 1); }, 3500);
})();
