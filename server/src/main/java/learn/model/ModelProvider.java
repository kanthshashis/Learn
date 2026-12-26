package learn.model;

/**
 * One AI supplier. This is the only place where the product meets a supplier's format.
 * To add a supplier, implement this and add one line to {@link Providers}.
 */
public interface ModelProvider {

    /** The answer as plain text. It may be empty when the model stopped before it wrote anything. */
    String answer(ChatRequest request) throws ModelException, InterruptedException;
}
