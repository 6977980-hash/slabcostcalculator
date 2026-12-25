<?php
/**
 * AUTHOR BOX TEMPLATE PART
 *
 * States only what is true and documented: who runs the site and where the
 * numbers come from. Add a technical reviewer here only when a real, named
 * person has reviewed the content and agreed to be listed.
 *
 * @package SlabCostCalculator
 */

if (!defined('ABSPATH')) {
    exit;
}
?>

<div class="author-box">
  <div class="author-avatar" aria-hidden="true">
    AA
  </div>
  <div class="author-meta">
    <p class="author-name">Created and maintained by <?php echo esc_html(SLAB_AUTHOR_NAME); ?></p>
    <div class="author-role">Slab Cost Calculator</div>
    <div class="author-bio">
      Prices on this site are modelled planning estimates, not contractor quotes or survey results, and no licensed engineer has reviewed the content. See <a href="<?php echo esc_url(home_url('/methodology/')); ?>">how the numbers are calculated</a> and <a href="<?php echo esc_url(home_url('/authors/')); ?>">who runs this site</a>.
    </div>
  </div>
</div>
