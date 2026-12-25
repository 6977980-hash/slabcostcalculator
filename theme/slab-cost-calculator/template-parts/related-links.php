<?php
/**
 * RELATED GUIDES & CALCULATORS TEMPLATE PART
 *
 * Lists inc/related-links.php for the page slug passed as $args['slug'].
 * Prints nothing for a page without a list.
 *
 * @package SlabCostCalculator
 */

if (!defined('ABSPATH')) {
    exit;
}

$slab_related = Slab_Related_Links::get(isset($args['slug']) ? $args['slug'] : '');
if (empty($slab_related)) {
    return;
}
?>
<h2 id="related">Related Guides &amp; Calculators</h2>
<ul>
  <?php foreach ($slab_related as $slab_link) : ?>
  <li><a href="<?php echo esc_url(home_url($slab_link['path'])); ?>"><?php echo esc_html($slab_link['text']); ?></a></li>
  <?php endforeach; ?>
</ul>
