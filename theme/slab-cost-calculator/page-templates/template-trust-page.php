<?php
/**
 * Template Name: Trust & Editorial Policy Pages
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
  <div class="container container-narrow">
    <article class="article-content">
      <?php
      global $post;
      $slug = $post ? $post->post_name : '';
      // These pages' text lives in this template, so WordPress does not know
      // when it changed; SLAB_POLICY_UPDATED does.
      $revised = get_the_modified_date('Y-m-d');
      if (in_array($slug, ['about', 'authors', 'editorial-policy', 'contact', 'privacy-policy'], true)) {
          $revised = max($revised, SLAB_POLICY_UPDATED);
      }
      ?>
      <header class="page-header" style="margin-bottom: 2rem;">
        <h1 class="hero-title"><?php the_title(); ?></h1>
        <div class="trust-bar">
          <div class="trust-item"><strong>Last revised:</strong> <time datetime="<?php echo esc_attr($revised); ?>"><?php echo esc_html(wp_date('F j, Y', strtotime($revised . ' 12:00:00'))); ?></time></div>
        </div>
      </header>

      <?php if ($slug === 'about') : ?>
        <h2>About Slab Cost Calculator</h2>
        <p>
          <strong>Slab Cost Calculator</strong> is a free, independent website for budgeting concrete slabs, created and maintained by <strong><?php echo esc_html(SLAB_AUTHOR_NAME); ?></strong>. It helps homeowners and contractors work out how much concrete a slab needs, what the job is likely to cost, and whether a quote looks reasonable.
        </p>

        <h2>How the Calculators Work</h2>
        <ul>
          <li><strong>Published formulas.</strong> Every formula, conversion and allowance is written out on the <a href="<?php echo esc_url(home_url('/methodology/')); ?>">methodology page</a>.</li>
          <li><strong>The whole job, not just concrete.</strong> Estimates can include excavation, gravel base, forms, vapor barrier, reinforcement, delivery, finishing and labor.</li>
          <li><strong>Your own prices.</strong> Every default rate can be replaced with the price your local supplier or contractor gives you.</li>
        </ul>

        <h2>Where the Prices Come From</h2>
        <p>
          Default prices are modelled editorial estimates of typical U.S. prices. They are not a survey of contractors or suppliers, and they are not quotes. All of them are listed in the <a href="<?php echo esc_url(home_url('/concrete-price-report/')); ?>">concrete price report</a>.
        </p>

        <h2>What This Site Is Not</h2>
        <p>
          It is a planning tool, not an engineering service. No licensed engineer has reviewed the site. For foundations, structural slabs or difficult soil, use a licensed engineer and your local building department. See the <a href="<?php echo esc_url(home_url('/disclaimer/')); ?>">disclaimer</a>.
        </p>
        <p>
          Found a mistake? <a href="<?php echo esc_url(home_url('/contact/')); ?>">Tell us</a> and we will check it.
        </p>

      <?php elseif ($slug === 'authors') : ?>
        <h2><?php echo esc_html(SLAB_AUTHOR_NAME); ?></h2>
        <p>
          Slab Cost Calculator is created and maintained by <strong><?php echo esc_html(SLAB_AUTHOR_NAME); ?></strong>, who is responsible for the calculators, the price model, the guides and corrections.
        </p>

        <h2>Technical Review</h2>
        <p>
          No licensed engineer or outside reviewer has reviewed this site. If a qualified person reviews any of it in the future, their name, their qualification and the pages they checked will be listed here.
        </p>
        <p>
          Guides name the code sections and industry documents they refer to, such as the International Residential Code and ACI 302.1R, so you can check them yourself. How prices are set and errors are corrected is explained in the <a href="<?php echo esc_url(home_url('/editorial-policy/')); ?>">editorial policy</a>.
        </p>
        <p>
          Contact: <a href="mailto:contact@slabcostcalculator.com">contact@slabcostcalculator.com</a>
        </p>

      <?php elseif ($slug === 'editorial-policy') : ?>
        <h2>How Content Is Made and Checked</h2>
        <p>
          The calculators and guides are created and maintained by <a href="<?php echo esc_url(home_url('/authors/')); ?>"><?php echo esc_html(SLAB_AUTHOR_NAME); ?></a>. This page explains what the numbers are based on and what happens when something is wrong.
        </p>
        <h3>Prices</h3>
        <p>
          Prices are modelled editorial estimates of typical U.S. prices, not contractor quotes and not survey results. They are kept in one data file that the calculator and the cost tables read, and the <a href="<?php echo esc_url(home_url('/concrete-price-report/')); ?>">price report</a> lists them with the date they were last reviewed. There is no fixed review schedule; the date changes when the prices are reviewed.
        </p>
        <h3>Formulas</h3>
        <p>
          Formulas are published on the <a href="<?php echo esc_url(home_url('/methodology/')); ?>">methodology page</a>. In December 2026 the slab cost calculator was compared with a separately written calculation across several thousand combinations of inputs.
        </p>
        <h3>Codes and Standards</h3>
        <p>
          Guides refer to documents such as the International Residential Code and guides from the American Concrete Institute (ACI). That is background for planning. It does not mean that a tool or a slab complies with those documents, and your local code always comes first.
        </p>
        <h3>Reviewers</h3>
        <p>
          No licensed engineer has reviewed the site. A reviewer will only be named if a real, qualified person has done the review and agreed to be listed.
        </p>
        <h3>Corrections</h3>
        <p>
          If you find an outdated price or a mistake, email <a href="mailto:contact@slabcostcalculator.com">contact@slabcostcalculator.com</a> with the page address. We check reports and correct confirmed errors.
        </p>

      <?php elseif ($slug === 'disclaimer') : ?>
        <h2>Engineering &amp; Cost Disclaimer</h2>
        <div class="callout callout-warning">
          <div class="callout-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h20.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            Planning Estimates Only — Not Structural Engineering Advice
          </div>
          <p>
            The tools and information on Slab Cost Calculator are designed strictly for preliminary planning, rough budgeting, and general educational reference. They do not constitute certified civil or structural engineering services.
          </p>
        </div>
        <p>
          Soil bearing capacities, local seismic codes, frost depth requirements, municipal zoning regulations, and drainage mandates differ significantly across geographic jurisdictions. Always consult a licensed local civil engineer, building inspector, or certified concrete contractor before excavating or pouring structural foundations.
        </p>

      <?php elseif ($slug === 'contact') : ?>
        <h2>Contact Us</h2>
        <p>
          Have questions regarding our formulas, suggestions for additional construction calculators, or feedback on local prices? Send an email:
        </p>
        <div style="background: #ffffff; border: 1px solid var(--slate-200); padding: 1.5rem; border-radius: var(--radius-md); margin-top: 1.5rem;">
          <p><strong>Email:</strong> <a href="mailto:contact@slabcostcalculator.com">contact@slabcostcalculator.com</a></p>
          <p>If you are reporting a mistake, include the page address and the numbers you entered.</p>
        </div>

      <?php elseif ($slug === 'privacy-policy') : ?>
        <p>
          This policy explains what information is handled when you use slabcostcalculator.com. You do not need an account or any personal details to use the calculators.
        </p>

        <h2>What You Type into the Calculators</h2>
        <p>
          Sizes, prices and contractor quotes that you enter are processed in your own browser. They are not sent to our server or to Google Analytics, and we do not store them. PDF reports, images and copied summaries are also created on your device.
        </p>

        <h2>Google Analytics and Cookies</h2>
        <p>
          We use Google Analytics 4 to see how many people visit and which pages they use. It loads on the pages of this site and collects information such as the page address, the page or site that sent you here, your approximate location, your browser and device type, and basic interactions such as scrolling, file downloads or clicks on outside links. Your browser sends Google your IP address when it connects.
        </p>
        <p>Google Analytics sets these cookies on this site:</p>
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Cookie</th><th>Purpose</th><th>Default lifetime</th></tr></thead>
            <tbody>
              <tr><td>_ga</td><td>Tells visitors apart with a random number</td><td>Up to 2 years</td></tr>
              <tr><td>_ga_VMK7ZY8NTC</td><td>Keeps track of your visit</td><td>Up to 2 years</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          Some browsers delete these cookies sooner. Google explains how it uses this data in <a href="https://policies.google.com/technologies/partner-sites" rel="noopener" target="_blank">How Google uses information from sites or apps that use our services</a>.
        </p>

        <h2>Advertising</h2>
        <p>
          We do not show ads at the moment. We may use Google AdSense in the future. If ads are shown:
        </p>
        <ul>
          <li>Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this website or other websites.</li>
          <li>Google's advertising cookies let Google and its partners serve ads to you based on your visits to this site and other sites on the internet.</li>
          <li>You can turn off personalized advertising in <a href="https://adssettings.google.com/" rel="noopener" target="_blank">Google Ads Settings</a>, or opt out of personalized advertising cookies from other participating vendors at <a href="https://www.aboutads.info/" rel="noopener" target="_blank">aboutads.info</a>.</li>
        </ul>

        <h2>Your Choices</h2>
        <ul>
          <li>Block or delete cookies in your browser settings. The calculators work without them.</li>
          <li>Install the <a href="https://tools.google.com/dlpage/gaoptout" rel="noopener" target="_blank">Google Analytics opt-out browser add-on</a>.</li>
        </ul>

        <h2>Server Logs and Email</h2>
        <p>
          Like most websites, our hosting provider may record technical details of each request, such as IP address, browser and page address, to keep the site running and secure. If you email us, we use your address and message to answer you.
        </p>

        <h2>Links and the Embedded Calculator</h2>
        <p>
          Our pages link to other websites, which have their own privacy policies. The calculator that other websites can embed does not load Google Analytics from us; the website showing it may use its own tracking.
        </p>

        <h2>Changes and Contact</h2>
        <p>
          When this policy changes, the date at the top changes too. For questions about privacy, or to ask us to delete an email you sent, write to <a href="mailto:contact@slabcostcalculator.com">contact@slabcostcalculator.com</a>.
        </p>

      <?php elseif ($slug === 'terms') : ?>
        <h2>Terms of Use</h2>
        <p>
          By accessing or using the Slab Cost Calculator website and tools, you agree to these Terms of Use and acknowledge that all estimates are provided "as is" without warranty of any kind.
        </p>
      <?php else : ?>
        <?php
        while (have_posts()) : the_post();
          the_content();
        endwhile;
        ?>
      <?php endif; ?>

    </article>
  </div>
</main>

<?php
get_footer();
