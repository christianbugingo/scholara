-- Stable, weighted English search document. This function is an index expression,
-- not a writable column; titles/providers rank above summary, tags and fields.
CREATE FUNCTION public.scholarship_search_document(text,text,text,text[],text[])
RETURNS tsvector LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = pg_catalog
AS $$
 SELECT setweight(to_tsvector('english',coalesce($1,'')), 'A') ||
        setweight(to_tsvector('english',coalesce($2,'')), 'A') ||
        setweight(to_tsvector('english',coalesce($3,'')), 'B') ||
        setweight(to_tsvector('english',coalesce(array_to_string($4,' '),'')), 'B') ||
        setweight(to_tsvector('english',coalesce(array_to_string($5,' '),'')), 'C');
$$;
CREATE INDEX "Scholarship_search_document_idx" ON "Scholarship" USING GIN
 (public.scholarship_search_document("title","providerName","summary","tags","fieldsOfStudy"));
