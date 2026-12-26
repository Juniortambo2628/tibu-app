<?php

namespace App\Http\Controllers;

use App\Models\Blog;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class BlogPublicController extends Controller
{
    public function index(Request $request)
    {
        $query = Blog::with('author')->where('is_published', true)
            ->search($request->input('search'));

        // Tag Filter
        if ($request->filled('tag')) {
            $tag = $request->input('tag');
            $query->whereJsonContains('tags', $tag);
        }

        // Sort
        $sort = $request->input('sort', 'latest');
        if ($sort === 'latest') {
            $query->latest();
        } elseif ($sort === 'oldest') {
            $query->oldest();
        } elseif ($sort === 'alphabetical') {
            $query->orderBy('title', 'asc');
        }

        $blogs = $query->paginate(12)->withQueryString();

        // Get all unique tags for the sidebar
        $allTags = Blog::where('is_published', true)
            ->get()
            ->pluck('tags')
            ->flatten()
            ->unique()
            ->values()
            ->toArray();

        return Inertia::render('Website/Blog/Index', [
            'seo' => [
                'title' => 'Health journal',
                'description' => 'Health tips, insights and updates from our team.',
                // Search and filter results are not pages of their own.
                'index' => ! $request->hasAny(['search', 'tag', 'sort', 'page']),
            ],
            'blogs' => $blogs,
            'filters' => (object) [
                'search' => $request->input('search', ''),
                'tag' => $request->input('tag', ''),
                'sort' => $request->input('sort', 'latest'),
            ],
            'allTags' => $allTags,
        ]);
    }

    public function show($slug)
    {
        $blog = Blog::with('author')->where('is_published', true)->where('slug', $slug)->firstOrFail();

        return Inertia::render('Website/Blog/Show', [
            'seo' => [
                'title' => $blog->title,
                'description' => Str::limit($blog->excerpt ?: strip_tags((string) $blog->content), 155),
            ],
            'blog' => $blog,
        ]);
    }
}
