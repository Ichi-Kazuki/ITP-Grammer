CREATE TABLE `blueprint_distractors` (
	`item_version_id` text NOT NULL,
	`label` text NOT NULL,
	`mechanism` text NOT NULL,
	`rationale` text NOT NULL,
	PRIMARY KEY(`item_version_id`, `label`),
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `blueprint_secondary_skills` (
	`item_version_id` text NOT NULL,
	`skill_id` text NOT NULL,
	PRIMARY KEY(`item_version_id`, `skill_id`),
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`skill_id`) REFERENCES `skills`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `item_blueprints` (
	`item_version_id` text PRIMARY KEY NOT NULL,
	`primary_skill_id` text NOT NULL,
	`sentence_pattern` text NOT NULL,
	`required_reasoning` text NOT NULL,
	`explanation` text NOT NULL,
	`validation_status` text DEFAULT 'DRAFT' NOT NULL,
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`primary_skill_id`) REFERENCES `skills`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `item_quality_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`item_version_id` text NOT NULL,
	`reviewer_id` text,
	`format_fidelity` integer,
	`grammar_target_quality` integer,
	`unique_answer_quality` integer,
	`naturalness` integer,
	`distractor_quality` integer,
	`vocabulary_appropriateness` integer,
	`difficulty_fidelity` integer,
	`overall_fidelity` integer,
	`notes` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "quality_format_fidelity_check" CHECK("item_quality_reviews"."format_fidelity" is null or ("item_quality_reviews"."format_fidelity" between 0 and 100)),
	CONSTRAINT "quality_grammar_target_check" CHECK("item_quality_reviews"."grammar_target_quality" is null or ("item_quality_reviews"."grammar_target_quality" between 0 and 100)),
	CONSTRAINT "quality_unique_answer_check" CHECK("item_quality_reviews"."unique_answer_quality" is null or ("item_quality_reviews"."unique_answer_quality" between 0 and 100)),
	CONSTRAINT "quality_naturalness_check" CHECK("item_quality_reviews"."naturalness" is null or ("item_quality_reviews"."naturalness" between 0 and 100)),
	CONSTRAINT "quality_distractor_check" CHECK("item_quality_reviews"."distractor_quality" is null or ("item_quality_reviews"."distractor_quality" between 0 and 100)),
	CONSTRAINT "quality_vocabulary_check" CHECK("item_quality_reviews"."vocabulary_appropriateness" is null or ("item_quality_reviews"."vocabulary_appropriateness" between 0 and 100)),
	CONSTRAINT "quality_difficulty_check" CHECK("item_quality_reviews"."difficulty_fidelity" is null or ("item_quality_reviews"."difficulty_fidelity" between 0 and 100)),
	CONSTRAINT "quality_overall_check" CHECK("item_quality_reviews"."overall_fidelity" is null or ("item_quality_reviews"."overall_fidelity" between 0 and 100))
);
--> statement-breakpoint
CREATE TABLE `item_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`version_number` integer NOT NULL,
	`publication_status` text DEFAULT 'DRAFT' NOT NULL,
	`editor_difficulty` integer NOT NULL,
	`empirical_difficulty` real,
	`content_hash` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`published_at` text,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "item_versions_editor_difficulty_check" CHECK("item_versions"."editor_difficulty" between 1 and 5)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `item_versions_item_version_unique` ON `item_versions` (`item_id`,`version_number`);--> statement-breakpoint
CREATE TABLE `items` (
	`id` text PRIMARY KEY NOT NULL,
	`item_type` text NOT NULL,
	`provenance` text DEFAULT 'DEVELOPMENT_SEED' NOT NULL,
	`lifecycle_status` text DEFAULT 'ACTIVE' NOT NULL,
	`development_order` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `items_development_order_unique` ON `items` (`development_order`);--> statement-breakpoint
CREATE TABLE `learners` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `responses` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`item_version_id` text NOT NULL,
	`selected_label` text NOT NULL,
	`is_correct` integer NOT NULL,
	`answered_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `study_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `responses_session_item_unique` ON `responses` (`session_id`,`item_version_id`);--> statement-breakpoint
CREATE INDEX `responses_item_version_idx` ON `responses` (`item_version_id`);--> statement-breakpoint
CREATE TABLE `session_items` (
	`session_id` text NOT NULL,
	`position` integer NOT NULL,
	`item_version_id` text NOT NULL,
	PRIMARY KEY(`session_id`, `position`),
	FOREIGN KEY (`session_id`) REFERENCES `study_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_items_version_unique` ON `session_items` (`session_id`,`item_version_id`);--> statement-breakpoint
CREATE TABLE `skills` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name_ja` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `skills_code_unique` ON `skills` (`code`);--> statement-breakpoint
CREATE TABLE `structure_options` (
	`item_version_id` text NOT NULL,
	`label` text NOT NULL,
	`text` text NOT NULL,
	`is_correct` integer DEFAULT false NOT NULL,
	`explanation` text NOT NULL,
	PRIMARY KEY(`item_version_id`, `label`),
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `structure_one_correct_max` ON `structure_options` (`item_version_id`) WHERE "structure_options"."is_correct" = 1;--> statement-breakpoint
CREATE TABLE `structure_questions` (
	`item_version_id` text PRIMARY KEY NOT NULL,
	`sentence_with_blank` text NOT NULL,
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`learner_id` text NOT NULL,
	`mode` text DEFAULT 'PRACTICE' NOT NULL,
	`status` text DEFAULT 'IN_PROGRESS' NOT NULL,
	`current_position` integer DEFAULT 0 NOT NULL,
	`started_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`completed_at` text,
	FOREIGN KEY (`learner_id`) REFERENCES `learners`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `study_sessions_learner_status_idx` ON `study_sessions` (`learner_id`,`status`);--> statement-breakpoint
CREATE TABLE `written_expression_parts` (
	`item_version_id` text NOT NULL,
	`ordinal` integer NOT NULL,
	`text` text NOT NULL,
	`label` text,
	`is_error` integer DEFAULT false NOT NULL,
	`explanation` text,
	`correction_text` text,
	PRIMARY KEY(`item_version_id`, `ordinal`),
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `written_expression_label_unique` ON `written_expression_parts` (`item_version_id`,`label`);--> statement-breakpoint
CREATE UNIQUE INDEX `written_expression_one_error_max` ON `written_expression_parts` (`item_version_id`) WHERE "written_expression_parts"."is_error" = 1;--> statement-breakpoint
CREATE TABLE `written_expression_questions` (
	`item_version_id` text PRIMARY KEY NOT NULL,
	FOREIGN KEY (`item_version_id`) REFERENCES `item_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
