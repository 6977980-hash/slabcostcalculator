<?php
/**
 * CATEGORY ARCHIVE TEMPLATE
 *
 * @package SlabCostCalculator
 */

if (!defined('ABSPATH')) {
    exit;
}

get_header();
slab_render_breadcrumbs();
?>

<main id="primary" tabindex="-1" class="site-main">
  <div class="container">
    <header class="page-header" style="margin-bottom: 2.5rem;">
      <h1 class="hero-title"><?php single_cat_title(); ?></h1>
      <?php the_archive_description('<div class="hero-subtitle">', '</div>'); ?>
    </header>

    <div class="content-grid">
      <div>
        <?php if (is_category('cost-guides')) : ?>
          <?php // The 10x10, 12x12, 20x20 and 24x24 guides moved to size pages. ?>
          <section style="margin-bottom: 2.5rem;" aria-labelledby="cost-by-size">
            <h2 id="cost-by-size" style="font-size: 1.5rem; font-weight: 800; margin-bottom: 0.75rem;">Slab Cost by Size</h2>
            <div class="table-responsive">
              <table class="data-table">
                <thead><tr><th>Slab size</th><th>Thickness</th><th>Concrete with waste</th><th>Installed cost</th></tr></thead>
                <tbody>
                  <?php foreach (array_keys(Slab_Size_Pages::retired_articles()) as $slab_size) : $slab_row = Slab_Size_Pages::data($slab_size); ?>
                  <tr>
                    <td><a href="<?php echo esc_url(home_url(Slab_Size_Pages::path($slab_size))); ?>"><?php echo esc_html($slab_size); ?> concrete slab cost</a></td>
                    <td><?php echo (int) $slab_row['t']; ?> in</td>
                    <td><?php echo esc_html(number_format($slab_row['est']['order_yd'], 2)); ?> yd³</td>
                    <td><?php echo esc_html(Slab_Data::money_range($slab_row['installed'], 0, '–')); ?></td>
                  </tr>
                  <?php endforeach; ?>
                </tbody>
              </table>
              <div class="table-caption">All sizes from 8 × 8 to 60 × 100 ft: <a href="<?php echo esc_url(home_url(Slab_Size_Pages::hub_path())); ?>">concrete slab cost by size</a>.</div>
            </div>
          </section>
        <?php endif; ?>

        <?php if (have_posts()) : ?>
          <div style="display: flex; flex-direction: column; gap: 2rem;">
            <?php while (have_posts()) : the_post(); ?>
              <article class="sidebar-widget" style="margin-bottom: 0;">
                <h2 style="font-size: 1.5rem; font-weight: 800; margin-top: 0; margin-bottom: 0.5rem; border: none; padding: 0;">
                  <a href="<?php the_permalink(); ?>"><?php the_title(); ?></a>
                </h2>
                <div class="article-excerpt" style="color: var(--slate-600); margin-bottom: 1rem;">
                  <?php the_excerpt(); ?>
                </div>
                <a href="<?php the_permalink(); ?>" style="font-weight: 700;">Read Guide &rarr;</a>
              </article>
            <?php endwhile; ?>
          </div>
          <div style="margin-top: 2rem;">
            <?php the_posts_pagination(); ?>
          </div>
        <?php else : ?>
          <p>No posts found in this category.</p>
        <?php endif; ?>
      </div>

      <aside class="sidebar-col">
        <div class="sidebar-widget">
          <div class="widget-title">Popular Calculators</div>
          <ul class="calculator-nav-list">
            <li class="calculator-nav-item"><a href="<?php echo esc_url(home_url('/')); ?>">Concrete Slab Cost Calculator</a></li>
            <li class="calculator-nav-item"><a href="<?php echo esc_url(home_url('/concrete-volume-calculator/')); ?>">Volume Calculator</a></li>
            <li class="calculator-nav-item"><a href="<?php echo esc_url(home_url('/concrete-bags-calculator/')); ?>">Bags Calculator</a></li>
          </ul>
        </div>
      </aside>
    </div>
  </div>
</main>

<?php
get_footer();
