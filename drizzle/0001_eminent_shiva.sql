ALTER TABLE `item_blueprints` ADD `correct_reason` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `item_blueprints` ADD `reasoning_summary` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `item_blueprints` ADD `grammar_rule` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `item_versions` ADD `content_set` text DEFAULT 'DEVELOPMENT_SEED' NOT NULL;