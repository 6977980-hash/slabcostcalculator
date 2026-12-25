/**
 * SLAB COST CALCULATOR - CORE THEME SCRIPTS
 * Mobile menu, accordion FAQs, smooth interactions, and accessibility focus management.
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    initMobileNav();
    initFAQAccordions();
    initScrollableTables();
  });

  // Mobile Navigation Drawer Toggle
  function initMobileNav() {
    const toggleBtn = document.querySelector('.mobile-menu-toggle');
    const navLinks = document.querySelector('.primary-nav .nav-links');

    if (!toggleBtn || !navLinks) return;

    // Escape closes the open menu and returns focus to its button.
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
        toggleBtn.click();
        toggleBtn.focus();
      }
    });

    toggleBtn.addEventListener('click', () => {
      const isExpanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', !isExpanded);
      
      if (navLinks.style.display === 'flex') {
        navLinks.style.display = 'none';
      } else {
        navLinks.style.display = 'flex';
        navLinks.style.flexDirection = 'column';
        navLinks.style.position = 'absolute';
        navLinks.style.top = '72px';
        navLinks.style.left = '0';
        navLinks.style.right = '0';
        navLinks.style.backgroundColor = '#ffffff';
        navLinks.style.padding = '1rem';
        navLinks.style.borderBottom = '1px solid #e2e8f0';
        navLinks.style.boxShadow = '0 10px 15px -3px rgba(0, 0, 0, 0.1)';
      }
    });
  }

  // Tables wider than the screen scroll sideways. Give those a Tab stop so
  // they can be scrolled from the keyboard; tables that fit get none.
  function initScrollableTables() {
    const boxes = document.querySelectorAll('.table-responsive');
    if (!boxes.length) return;

    // Name each table after the heading above it, numbered if one repeats.
    const labels = new Map();
    const used = {};
    let heading = '';
    document.querySelectorAll('h1, h2, h3, .table-responsive').forEach(el => {
      if (!el.classList.contains('table-responsive')) {
        heading = el.textContent.trim();
        return;
      }
      used[heading] = (used[heading] || 0) + 1;
      labels.set(el, 'Table: ' + heading + (used[heading] > 1 ? ' (' + used[heading] + ')' : ''));
    });

    const update = () => boxes.forEach(box => {
      if (box.scrollWidth > box.clientWidth + 1) {
        if (box.hasAttribute('tabindex')) return;
        box.setAttribute('tabindex', '0');
        box.setAttribute('role', 'region');
        box.setAttribute('aria-label', labels.get(box));
      } else if (box.hasAttribute('tabindex')) {
        ['tabindex', 'role', 'aria-label'].forEach(a => box.removeAttribute(a));
      }
    });

    update();
    let timer;
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(update, 150);
    });
  }

  // FAQ Accordions
  function initFAQAccordions() {
    const faqItems = document.querySelectorAll('.faq-item');
    if (!faqItems.length) return;

    faqItems.forEach(item => {
      const btn = item.querySelector('.faq-question');
      if (!btn) return;

      btn.addEventListener('click', () => {
        const isOpen = item.classList.contains('active');
        
        // Optional: close other open items in the same section
        // faqItems.forEach(i => i.classList.remove('active'));

        if (!isOpen) {
          item.classList.add('active');
          btn.setAttribute('aria-expanded', 'true');
        } else {
          item.classList.remove('active');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

})();
