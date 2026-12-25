<?php
/**
 * XML SITEMAP
 *
 * The site has one sitemap: WordPress core's /wp-sitemap.xml, which
 * robots.txt already lists. The theme used to serve a second one at
 * /sitemap.xml that disagreed with it (hubs listed twice, lastmod always
 * "today", no robots.txt entry). Now:
 *  - the core sitemap leaves out the Pages that 301 elsewhere,
 *  - it gains a small "hubs" sitemap for /knowledgebase/, the one listing
 *    page that has no Page row for core to find,
 *  - /sitemap.xml 301s to /wp-sitemap.xml for anyone who submitted it.
 *
 * @package SlabCostCalculator
 */

if (!defined('ABSPATH')) {
    exit;
}

class Slab_Sitemap_Generator {

    public static function init() {
        add_action('init', [__CLASS__, 'register_rewrite']);
        add_action('init', [__CLASS__, 'register_hub_provider']);
        add_action('template_redirect', [__CLASS__, 'redirect_legacy_sitemap'], 0);
        add_filter('wp_sitemaps_posts_query_args', [__CLASS__, 'exclude_redirected_pages_from_core_sitemap'], 10, 2);
        add_filter('wp_sitemaps_posts_entry', [__CLASS__, 'page_lastmod'], 20, 2);
        add_filter('wp_sitemaps_posts_show_on_front_entry', [__CLASS__, 'home_lastmod']);
        add_filter('wp_sitemaps_taxonomies_entry', [__CLASS__, 'category_lastmod'], 10, 3);
        add_action('pre_get_posts', [__CLASS__, 'hide_retired_articles']);
    }

    /** Pages whose content the theme builds: WordPress only knows when the row was saved. */
    public static function page_lastmod($entry, $post) {
        if ($post->post_type === 'page') {
            $entry['lastmod'] = Slab_Content_Dates::later($entry['lastmod'] ?? '', Slab_Content_Dates::for_page($post->post_name));
        }
        return $entry;
    }

    public static function home_lastmod($entry) {
        $entry['lastmod'] = Slab_Content_Dates::iso(Slab_Content_Dates::get('home'));
        return $entry;
    }

    /** A category changes when one of the posts it lists changes. */
    public static function category_lastmod($entry, $term_id, $taxonomy) {
        if ($taxonomy !== 'category') {
            return $entry;
        }
        $posts = get_posts(['category__in' => [(int) $term_id], 'numberposts' => -1, 'exclude' => Slab_Size_Pages::retired_article_ids()]);
        $last = '';
        foreach ($posts as $p) {
            $last = Slab_Content_Dates::later(
                Slab_Content_Dates::later($last, gmdate('Y-m-d', strtotime($p->post_modified_gmt))),
                Slab_Post_Articles::updated($p)
            );
        }
        // This category also lists size prices (category.php).
        if (get_term_field('slug', (int) $term_id, 'category') === 'cost-guides') {
            $last = Slab_Content_Dates::later($last, Slab_Content_Dates::get('cost-guides'));
        }
        if ($last) {
            $entry['lastmod'] = $last;
        }
        return $entry;
    }

    /**
     * Listing pages must not link the four size articles that 301 to a size
     * page. Single requests are left alone: the redirect needs the post.
     */
    public static function hide_retired_articles($query) {
        if (is_admin() || !$query->is_main_query() || $query->is_singular()) {
            return;
        }
        if ($query->is_home() || $query->is_category() || $query->is_search() || $query->is_archive() || $query->is_feed()) {
            $query->set('post__not_in', array_merge((array) $query->get('post__not_in'), Slab_Size_Pages::retired_article_ids()));
        }
    }

    /**
     * Pages that Slab_Architecture_Router 301s to a blog post. Listing them
     * would hand crawlers "submitted URL redirected" warnings.
     */
    public static function exclude_redirected_pages_from_core_sitemap($args, $post_type) {
        if ($post_type === 'post') {
            // Size posts that now 301 to a size page.
            $ids = Slab_Size_Pages::retired_article_ids();
            if ($ids) {
                $existing = isset($args['post__not_in']) && is_array($args['post__not_in']) ? $args['post__not_in'] : [];
                $args['post__not_in'] = array_merge($existing, $ids);
            }
            return $args;
        }
        if ($post_type !== 'page') {
            return $args;
        }

        // The four NxN Pages are shadowed by the size-page route; the hubs
        // sitemap lists those URLs once.
        $redirected_page_slugs = [
            '10x10-concrete-slab-cost', '12x12-concrete-slab-cost',
            '20x20-concrete-slab-cost', '24x24-concrete-slab-cost',
            'concrete-cost-per-square-foot', 'concrete-cost-per-cubic-yard',
            'concrete-slab-cost',
        ];

        $exclude_ids = [];
        foreach ($redirected_page_slugs as $slug) {
            $p = get_page_by_path($slug, OBJECT, 'page');
            if ($p) {
                $exclude_ids[] = $p->ID;
            }
        }

        if (!empty($exclude_ids)) {
            $existing = isset($args['post__not_in']) && is_array($args['post__not_in']) ? $args['post__not_in'] : [];
            $args['post__not_in'] = array_merge($existing, $exclude_ids);
        }

        return $args;
    }

    public static function register_rewrite() {
        add_rewrite_rule('^sitemap\.xml$', 'index.php?slab_sitemap=1', 'top');
        add_rewrite_tag('%slab_sitemap%', '1');
    }

    public static function redirect_legacy_sitemap() {
        if (get_query_var('slab_sitemap') !== '1') {
            return;
        }
        wp_safe_redirect(home_url('/wp-sitemap.xml'), 301);
        exit;
    }

    public static function register_hub_provider() {
        if (!function_exists('wp_register_sitemap_provider') || !class_exists('WP_Sitemaps_Provider')) {
            return;
        }
        wp_register_sitemap_provider('hubs', new Slab_Hub_Sitemap_Provider());
    }
}

if (class_exists('WP_Sitemaps_Provider')) {
    /**
     * /wp-sitemap-hubs-1.xml: pages served by a rewrite rule rather than a
     * Page: /knowledgebase/, the quote checker, the slab size pages and the
     * routed tools. /calculators/, /cost-guides/ and /how-to/ also exist as
     * Pages, so core already lists them.
     */
    class Slab_Hub_Sitemap_Provider extends WP_Sitemaps_Provider {

        public function __construct() {
            $this->name        = 'hubs';
            $this->object_type = 'hubs';
        }

        public function get_url_list($page_num, $object_subtype = '') {
            if ((int) $page_num !== 1) {
                return [];
            }
            $entry = ['loc' => home_url('/knowledgebase/')];
            // The knowledgebase lists every post, so it changes when the
            // newest post changes.
            $last = '';
            foreach (get_posts(['numberposts' => -1, 'exclude' => Slab_Size_Pages::retired_article_ids()]) as $p) {
                $last = Slab_Content_Dates::later(
                    Slab_Content_Dates::later($last, gmdate('Y-m-d', strtotime($p->post_modified_gmt))),
                    Slab_Post_Articles::updated($p)
                );
            }
            if ($last) {
                $entry['lastmod'] = $last;
            }
            $urls = [$entry];
            // Path => slab_route, whose date is in inc/content-dates.php.
            $paths = ['/concrete-quote-checker/' => 'quote_checker'];
            // Phase 6: slab size pages, the size hub and the routed tools.
            $paths[Slab_Size_Pages::hub_path()] = 'size_hub';
            foreach (array_keys(Slab_Size_Pages::sizes()) as $size) {
                $paths[Slab_Size_Pages::path($size)] = 'size_page';
            }
            foreach (array_keys(Slab_Tool_Pages::directory()) as $slug) {
                $paths['/' . $slug . '/'] = 'tool_page';
            }
            // Phase 7: price report, state prices, embed page. The CSV and
            // the iframe page are not listed (noindex).
            $paths['/concrete-price-report/'] = 'price_report';
            $paths[Slab_State_Pages::hub_path()] = 'state_hub';
            foreach (array_keys(Slab_State_Pages::states()) as $slug) {
                $paths[Slab_State_Pages::path($slug)] = 'state_page';
            }
            $paths[Slab_Embed_Widget::info_path()] = 'embed_info';
            foreach ($paths as $path => $route) {
                $urls[] = ['loc' => home_url($path), 'lastmod' => Slab_Content_Dates::iso(Slab_Content_Dates::for_route($route))];
            }
            return $urls;
        }

        public function get_max_num_pages($object_subtype = '') {
            return 1;
        }
    }
}

Slab_Sitemap_Generator::init();
