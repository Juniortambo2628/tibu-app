<?php

namespace Database\Seeders;

use App\Models\Blog;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class BlogSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $admin = User::where('username', 'admin')->first();
        $authorId = $admin ? $admin->user_id : 1;

        // General patient-education posts to start the facility's journal;
        // facilities edit or replace them in CMS → Blog.
        $posts = [
            [
                'title' => 'Preparing for Your Clinic Visit',
                'excerpt' => 'A few simple steps help you get the most out of every appointment.',
                'content' => 'Bring a list of your current medications, any previous test results, and the questions you would like to ask. Arrive a few minutes early to complete registration, and let us know about any allergies or changes in your health since your last visit.',
                'image_path' => '/assets/img/gallery/patient.jpg',
                'tags' => ['Patient Guide', 'Appointments'],
            ],
            [
                'title' => 'Understanding Your Lab Results',
                'excerpt' => 'What reference ranges mean, and why your clinician looks at the whole picture.',
                'content' => 'Each lab result is compared with a reference range — the values seen in most healthy people. A result slightly outside the range is not always a problem, and one inside it does not rule everything out. Your clinician reads results alongside your symptoms and history, so always discuss them together.',
                'image_path' => '/assets/img/auth/patient-auth-image.jpg',
                'tags' => ['Laboratory', 'Patient Guide'],
            ],
            [
                'title' => 'Taking Your Medicines Safely',
                'excerpt' => 'Simple habits that make your treatment work better.',
                'content' => 'Take medicines exactly as prescribed and finish the full course of antibiotics, even when you feel better. Keep a list of everything you take, including herbal remedies, and show it at every visit. Ask our pharmacists if you are unsure about doses, timing or side effects.',
                'image_path' => '/assets/img/auth/staff-auth-image.jpg',
                'tags' => ['Pharmacy', 'Wellness'],
            ],
        ];

        foreach ($posts as $post) {
            Blog::create(array_merge($post, [
                'slug' => Str::slug($post['title']).'-'.rand(100, 999),
                'author_id' => $authorId,
                'is_published' => true,
                'published_at' => now(),
            ]));
        }
    }
}
