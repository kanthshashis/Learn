package learn.model;

/** A model call that failed, sorted into the few cases that the site can explain to a person. */
public final class ModelException extends Exception {
    public enum Kind { BUSY, REFUSED, UNAVAILABLE }

    private final Kind kind;

    public ModelException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public Kind kind() {
        return kind;
    }
}
