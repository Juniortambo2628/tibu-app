<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Blog;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * A facility's own website (resources/js/Pages/Website), drawn with the OKJT
 * kit (@okjt/site) in the site root view.
 */
class FacilityWebsiteTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_home_page_is_a_kit_page_with_the_facilitys_website_settings(): void
    {
        Setting::create(['key' => 'hero_title', 'value' => 'Care close to home']);
        Setting::create(['key' => 'tax_rate', 'value' => '16']);

        $this->get(route('welcome'))
            ->assertOk()
            ->assertViewIs('site')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Website/Home')
                ->where('website.cms.hero_title', 'Care close to home')
                // Only the settings the website shows are sent.
                ->missing('website.cms.tax_rate')
                ->missing('cms')
                ->has('insurances'));
    }

    public function test_the_home_page_shows_the_latest_three_articles(): void
    {
        foreach (range(1, 5) as $n) {
            $this->article(['title' => "Article {$n}"]);
        }

        $this->get(route('welcome'))
            ->assertInertia(fn (Assert $page) => $page->has('blogs', 3));
    }

    public function test_each_policy_is_the_kits_legal_page_with_its_own_title(): void
    {
        foreach (['privacy-policy' => 'privacy', 'cookie-policy' => 'cookies', 'terms-of-service' => 'terms'] as $route => $document) {
            $this->get(route($route))
                ->assertOk()
                ->assertViewIs('site')
                ->assertInertia(fn (Assert $page) => $page
                    ->component('Website/Legal')
                    ->where('document', $document)
                    ->has('seo.title'));
        }
    }

    public function test_the_journal_lists_published_articles_and_does_not_index_searches(): void
    {
        $this->article(['is_published' => true, 'title' => 'Staying well']);
        $this->article(['is_published' => false, 'title' => 'Draft']);

        $this->get(route('blogs.public.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Website/Blog/Index')
                ->has('blogs.data', 1)
                ->where('blogs.data.0.title', 'Staying well')
                ->where('seo.index', true));

        $this->get(route('blogs.public.index', ['search' => 'well']))
            ->assertSee('<meta name="robots" content="noindex">', false)
            ->assertInertia(fn (Assert $page) => $page->where('seo.index', false));
    }

    public function test_an_article_has_its_own_title_and_drafts_are_not_public(): void
    {
        $article = $this->article(['is_published' => true, 'title' => 'Malaria in the rains']);
        $draft = $this->article(['is_published' => false]);

        $this->get(route('blogs.public.show', $article->slug))
            ->assertOk()
            ->assertSee('<title inertia>Malaria in the rains · ', false)
            ->assertInertia(fn (Assert $page) => $page
                ->component('Website/Blog/Show')
                ->where('blog.id', $article->id));

        $this->get(route('blogs.public.show', $draft->slug))->assertNotFound();
    }

    /** A published article (override any field). */
    private function article(array $fields = []): Blog
    {
        $title = $fields['title'] ?? 'Staying well';

        return Blog::create([
            'title' => $title,
            'slug' => Str::slug($title).'-'.Str::random(6),
            'excerpt' => 'Simple steps to keep your family well.',
            'content' => 'Wash your hands. Sleep under a net.',
            'author_id' => User::factory()->create()->user_id,
            'is_published' => true,
            'published_at' => now(),
            ...$fields,
        ]);
    }

    public function test_leaving_the_website_for_a_dashboard_page_is_a_full_page_load(): void
    {
        $version = $this->get(route('welcome'))->viewData('page')['version'];

        $this->get(route('login.staff'), ['X-Inertia' => 'true', 'X-Inertia-Version' => $version])
            ->assertStatus(409);
    }
}
