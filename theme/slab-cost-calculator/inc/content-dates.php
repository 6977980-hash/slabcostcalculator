<?php
/**
 * WHEN EACH GROUP OF PAGES LAST CHANGED
 *
 * Most pages are built by the theme, so WordPress cannot tell when their
 * content changed: the sitemap gave every routed page the price review date
 * (SLAB_CONTENT_UPDATED) and dated the calculator pages from the day they
 * were first saved. This list is the one place for the real dates. It feeds
 *  - lastmod in /wp-sitemap.xml (inc/sitemap-generator.php),
 *  - dateModified in the JSON-LD (inc/schema-generator.php),
 *  - the "Last Updated" line on the pages that show one.
 *
 * Change a date only when that group's content, prices or calculator
 * results change, not for styling, wording tweaks or new links: Google
 * ignores lastmod on sites where it moves without a real change.
 * SLAB_CONTENT_UPDATED (prices last reviewed) is separate and stays the date
 * someone last checked the prices themselves.
 *
 * Articles carry their own 'updated' date in inc/articles/<slug>.php.
 *
 * @package SlabCostCalculator
 */

if (!defined('ABSPATH')) {
    exit;
}

class Slab_Content_Dates {

    /** Group or page slug => Y-m-d of the last real change. */
    private static function dates() {
        return [
            'home'                     => '2026-12-25', // unit conversion, order volume, input checks
            'calculators'              => '2026-12-25', // input checks and new results on every tool
            'calculator_page'          => '2026-12-25',
            'tool_page'                => '2026-12-25',
            'concrete-quote-checker'   => '2026-12-25', // new verdicts and benchmark
            'size_page'                => '2026-12-25', // rebar counts and lists
            'size_hub'                 => '2026-11-22', // sizes added
            'state_page'               => '2026-12-25', // state price now shown on load in the calculator
            'state_hub'                => '2026-11-22', // state pages added
            'price_report'             => '2026-12-25', // method section reworded, change log
            'embed_info'               => '2026-10-13', // published
            'methodology'              => '2026-12-25',
            'cost-guides'              => '2026-12-25', // retired size articles removed
            'project_page'             => '2026-12-25', // scope, slope and code notes corrected
            'garage'                   => '2026-12-25', // scope, slope and code notes corrected
            'shed'                     => '2026-12-25', // scope, slope and code notes corrected
            'foundation'               => '2026-12-25', // scope, slope and code notes corrected
            'about'                    => SLAB_POLICY_UPDATED,
            'authors'                  => SLAB_POLICY_UPDATED,
            'editorial-policy'         => SLAB_POLICY_UPDATED,
            'contact'                  => SLAB_POLICY_UPDATED,
            'privacy-policy'           => SLAB_POLICY_UPDATED,
        ];
    }

    /** Y-m-d for a group or slug, or '' when the theme keeps no date for it. */
    public static function get($key) {
        $d = self::dates();
        return isset($d[$key]) ? $d[$key] : '';
    }

    /** Date for a WordPress Page the theme renders, by its slug. */
    public static function for_page($slug) {
        if (self::get($slug)) {
            return self::get($slug);
        }
        if (Slab_Calculator_Pages::tool($slug)) {
            return self::get('calculator_page');
        }
        return array_key_exists($slug, Slab_Applications::labels()) ? self::get('project_page') : '';
    }

    /** Date for a routed page (slab_route), or the price review date. */
    public static function for_route($route) {
        $keys = ['quote_checker' => 'concrete-quote-checker', 'calc_hub' => 'calculators', 'cost_guide_hub' => 'cost-guides'];
        return self::get(isset($keys[$route]) ? $keys[$route] : $route) ?: SLAB_CONTENT_UPDATED;
    }

    /** ISO 8601 timestamp for a Y-m-d date. */
    public static function iso($ymd) {
        return gmdate('c', strtotime($ymd . ' 12:00:00 UTC'));
    }

    /** The later of two dates given in any format strtotime() reads, as ISO 8601. */
    public static function later($a, $ymd) {
        if (!$ymd) {
            return $a;
        }
        return ($a && strtotime($a) >= strtotime($ymd . ' 12:00:00 UTC')) ? $a : self::iso($ymd);
    }

    /** "Last Updated" <time> element for a route or slug. */
    public static function time_tag($ymd) {
        return '<time datetime="' . esc_attr($ymd) . '">' . esc_html(wp_date('F j, Y', strtotime($ymd . ' 12:00:00'))) . '</time>';
    }
}
