<footer class="site-footer" role="contentinfo">
  <div class="container">
    <div class="footer-grid">
      <!-- Col 1: Branding -->
      <div class="footer-col branding-col">
        <a href="<?php echo esc_url(home_url('/')); ?>">
          <img src="<?php echo esc_url(get_template_directory_uri() . '/assets/images/logo.svg'); ?>" alt="Slab Cost Calculator Logo" style="filter: brightness(0) invert(1);" width="200" height="40">
        </a>
        <p class="footer-branding-text">
          Free concrete slab calculators and guides: volume, bags, base, reinforcement, labor and total project cost, with every formula published.
        </p>
      </div>

      <!-- Col 2: Calculators -->
      <nav class="footer-col" aria-labelledby="footer-calculators">
        <p class="footer-heading" id="footer-calculators">Calculators</p>
        <ul class="footer-links">
          <li><a href="<?php echo esc_url(home_url('/')); ?>">Concrete Slab Cost Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-volume-calculator/')); ?>">Concrete Volume Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-bags-calculator/')); ?>">Concrete Bags Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-yard-calculator/')); ?>">Concrete Yard Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-weight-calculator/')); ?>">Concrete Weight Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-cost-per-square-foot-calculator/')); ?>">Cost Per Sq Ft Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-rebar-calculator/')); ?>">Concrete Rebar Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/gravel-base-calculator/')); ?>">Gravel Base Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-footing-calculator/')); ?>">Concrete Footing Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-labor-cost-calculator/')); ?>">Concrete Labor Cost Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-removal-cost-calculator/')); ?>">Concrete Removal Calculator</a></li>
        </ul>
      </nav>

      <!-- Col 3: Cost Guides -->
      <nav class="footer-col" aria-labelledby="footer-guides">
        <p class="footer-heading" id="footer-guides">Cost Guides</p>
        <ul class="footer-links">
          <li><a href="<?php echo esc_url(home_url('/how-much-does-a-concrete-slab-cost/')); ?>">Concrete Slab Cost Overview</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-cost-per-square-foot-pricing-matrix/')); ?>">Cost Per Sq Ft (2026)</a></li>
          <li><a href="<?php echo esc_url(home_url('/10x10-concrete-slab-cost/')); ?>">10x10 Slab Cost Guide</a></li>
          <li><a href="<?php echo esc_url(home_url('/12x12-concrete-slab-cost/')); ?>">12x12 Slab Cost Guide</a></li>
          <li><a href="<?php echo esc_url(home_url('/20x20-concrete-slab-cost/')); ?>">20x20 Slab Cost Guide</a></li>
          <li><a href="<?php echo esc_url(home_url('/24x24-concrete-slab-cost/')); ?>">24x24 Garage Slab Cost</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-cost-per-cubic-yard-pricing-explained/')); ?>">Cost Per Cubic Yard</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-slab-cost-by-state/')); ?>">Slab Cost by State</a></li>
          <li><a href="<?php echo esc_url(home_url('/concrete-price-report/')); ?>">2026 Concrete Price Report</a></li>
          <li><a href="<?php echo esc_url(home_url('/embed-concrete-calculator/')); ?>">Embed Our Calculator</a></li>
        </ul>
      </nav>

      <!-- Col 4: Trust & Transparency -->
      <nav class="footer-col" aria-labelledby="footer-about">
        <p class="footer-heading" id="footer-about">About &amp; Policies</p>
        <ul class="footer-links">
          <li><a href="<?php echo esc_url(home_url('/about/')); ?>">About Slab Cost Calculator</a></li>
          <li><a href="<?php echo esc_url(home_url('/authors/')); ?>">About the Author</a></li>
          <li><a href="<?php echo esc_url(home_url('/methodology/')); ?>">Formulas &amp; Methodology</a></li>
          <li><a href="<?php echo esc_url(home_url('/editorial-policy/')); ?>">Editorial Policy</a></li>
          <li><a href="<?php echo esc_url(home_url('/contact/')); ?>">Contact Support</a></li>
          <li><a href="<?php echo esc_url(home_url('/privacy-policy/')); ?>">Privacy Policy</a></li>
          <li><a href="<?php echo esc_url(home_url('/terms/')); ?>">Terms of Service</a></li>
          <li><a href="<?php echo esc_url(home_url('/disclaimer/')); ?>">Engineering Disclaimer</a></li>
        </ul>
      </nav>
    </div>

    <!-- Engineering Disclaimer Notice -->
    <div class="footer-disclaimer-card">
      <strong>Engineering &amp; Estimating Disclaimer:</strong> The calculations, material estimates, pricing ranges, and volume outputs generated by this platform are intended strictly for budgeting, preliminary planning, and educational purposes. Actual project costs fluctuate based on local material supplier price schedules, site access difficulty, sub-grade soil compaction, municipal building codes, freeze-thaw frost line depths, and contractor labor rates. This website does not provide certified civil or structural engineering services. Always consult licensed local concrete contractors and local building inspection departments prior to pouring structural foundations.
    </div>

    <!-- Bottom Bar -->
    <div class="footer-bottom">
      <div>&copy; <?php echo date('Y'); ?> Slab Cost Calculator. All rights reserved.</div>
      <div>Planning estimates only, not structural design.</div>
    </div>
  </div>
</footer>

<div id="calc-toast" class="calc-toast" role="status" aria-live="polite"></div>

<?php wp_footer(); ?>
</body>
</html>
