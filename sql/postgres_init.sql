-- ==============================================================================
-- AI CINEMA DISCOVERY & RECOMMENDATION PLATFORM: PRODUCTION POSTGRESQL SCHEMA
-- Engine: PostgreSQL 16+ / 18+ (Neon Serverless)
-- Features: Multi-Tenancy, SCD Type 2, pgvector HNSW Indexing, Partitioned Events
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTENSIONS
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- ------------------------------------------------------------------------------
-- 2. TENANT DIMENSION (B2B SaaS Multi-Tenancy)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dim_tenant (
    tenant_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_name VARCHAR(255) NOT NULL,
    plan_tier VARCHAR(50) NOT NULL DEFAULT 'free',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------------------------
-- 3. API KEY DIMENSION
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dim_api_key (
    api_key_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES dim_tenant(tenant_id) ON DELETE CASCADE,
    api_key_hash VARCHAR(255) NOT NULL UNIQUE,
    key_prefix VARCHAR(10) NOT NULL,
    rate_limit_rpm INTEGER DEFAULT 60,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ,
    is_revoked BOOLEAN DEFAULT FALSE
);

-- ------------------------------------------------------------------------------
-- 4. USER DIMENSION (Multi-Tenant Analytical)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dim_user (
    user_sk UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES dim_tenant(tenant_id) ON DELETE CASCADE,
    external_user_id VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    password_hash VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant_id, external_user_id)
);

-- ------------------------------------------------------------------------------
-- 5. MOVIE DIMENSION (SCD Type 2 Historical)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dim_movie (
    movie_sk UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    movie_id BIGINT NOT NULL,
    title VARCHAR(500) NOT NULL,
    genres VARCHAR(500),
    release_date DATE,
    vote_average NUMERIC(4, 2),
    vote_count BIGINT,
    popularity NUMERIC(10, 3),
    is_current BOOLEAN DEFAULT TRUE,
    valid_from TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    valid_to TIMESTAMPTZ DEFAULT '9999-12-31 23:59:59+00'
);

CREATE INDEX IF NOT EXISTS idx_dim_movie_current ON dim_movie(movie_id) WHERE is_current = TRUE;

-- ------------------------------------------------------------------------------
-- 6. CORE SERVING MOVIES CATALOG (pgvector 768-D + HNSW Index)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS movies (
    id BIGINT PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    overview TEXT,
    genres VARCHAR(500),
    release_date DATE,
    release_year INTEGER,
    vote_average NUMERIC(4, 2),
    vote_count BIGINT,
    popularity NUMERIC(10, 3),
    poster_path VARCHAR(255),
    trailer_key VARCHAR(50),
    tags TEXT,
    embedding vector(768),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_movies_embedding_hnsw
ON movies
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_movies_vote ON movies(vote_average DESC, vote_count DESC);
CREATE INDEX IF NOT EXISTS idx_movies_release_year ON movies(release_year DESC);

-- ------------------------------------------------------------------------------
-- 7. CORE USERS & TASTE CENTROIDS (pgvector 768-D + HNSW Index)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(255) PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    taste_centroid vector(768)
);

CREATE INDEX IF NOT EXISTS idx_users_taste_centroid_hnsw
ON users
USING hnsw (taste_centroid vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- ------------------------------------------------------------------------------
-- 8. USER RATINGS STORE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ratings (
    user_id VARCHAR(255) NOT NULL,
    movie_id BIGINT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    rating NUMERIC(3, 1) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, movie_id)
);

CREATE INDEX IF NOT EXISTS idx_ratings_movie ON ratings(movie_id);
CREATE INDEX IF NOT EXISTS idx_ratings_user_time ON ratings(user_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 9. PARTITIONED EVENTS TABLE (Telemetry, Watchlist, Ratings, Clicks)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
    event_id VARCHAR(100) NOT NULL,
    tenant_id UUID DEFAULT '00000000-0000-0000-0000-000000000001',
    user_id VARCHAR(255) NOT NULL,
    movie_id BIGINT,
    event_type VARCHAR(50) NOT NULL,
    rating NUMERIC(3, 1),
    query_text VARCHAR(500),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (event_id, event_type)
) PARTITION BY LIST (event_type);

CREATE TABLE IF NOT EXISTS events_ratings PARTITION OF events
    FOR VALUES IN ('rating');

CREATE TABLE IF NOT EXISTS events_watchlist PARTITION OF events
    FOR VALUES IN ('watchlist_add', 'watchlist_remove');

CREATE TABLE IF NOT EXISTS events_interactions PARTITION OF events
    FOR VALUES IN ('click', 'view', 'search', 'impression');

CREATE TABLE IF NOT EXISTS events_default PARTITION OF events DEFAULT;

CREATE INDEX IF NOT EXISTS idx_events_user_time ON events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_movie ON events(movie_id, event_type);
CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at DESC);

-- ------------------------------------------------------------------------------
-- 10. BACKWARD COMPATIBILITY VIEW
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW user_events AS
SELECT
    event_id,
    user_id,
    movie_id,
    event_type,
    rating,
    created_at
FROM events;

-- ------------------------------------------------------------------------------
-- 11. ANALYTICAL FACT EVENT TABLE (For Lakehouse & Python ORM)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fact_user_event (
    event_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES dim_tenant(tenant_id) ON DELETE CASCADE,
    user_sk UUID REFERENCES dim_user(user_sk) ON DELETE SET NULL,
    movie_sk UUID REFERENCES dim_movie(movie_sk) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL,
    event_value NUMERIC(10, 2),
    query_text VARCHAR(500),
    context_device VARCHAR(100),
    context_os VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fact_event_time ON fact_user_event(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fact_event_user ON fact_user_event(user_sk, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fact_event_movie ON fact_user_event(movie_sk, event_type);

-- ------------------------------------------------------------------------------
-- 12. DEFAULT SEED DATA
-- ------------------------------------------------------------------------------
INSERT INTO dim_tenant (tenant_id, company_name, plan_tier)
VALUES ('00000000-0000-0000-0000-000000000001', 'Default Public Tenant', 'enterprise')
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO dim_api_key (tenant_id, api_key_hash, key_prefix, rate_limit_rpm)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    '$2b$12$7k3k0XlK3E5J/A9/B6v/IuD7n4w5K8g7j8G3F2D4S1A2F3G4H5J6K',
    'test_secre',
    1000
) ON CONFLICT (api_key_hash) DO NOTHING;

INSERT INTO users (id)
VALUES ('pavansofts')
ON CONFLICT (id) DO NOTHING;

INSERT INTO dim_user (tenant_id, external_user_id)
VALUES ('00000000-0000-0000-0000-000000000001', 'pavansofts')
ON CONFLICT (tenant_id, external_user_id) DO NOTHING;
